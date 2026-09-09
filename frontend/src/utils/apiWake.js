/**
 * Render free-tier services sleep when idle. First requests can take 30–90s
 * or fail with ERR_NETWORK/timeout before the dyno is ready.
 */
export function getApiHealthUrl() {
  const base = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
  if (!base) return '';
  return `${base}/health/`;
}

export function shouldWakeDeployedApi() {
  const url = import.meta.env.VITE_API_URL || '';
  return Boolean(import.meta.env.PROD) || /onrender\.com/i.test(url);
}

/** Fire-and-forget ping used on app load. */
export function pingApiWake(signal) {
  const healthUrl = getApiHealthUrl();
  if (!healthUrl || !shouldWakeDeployedApi()) return;
  fetch(healthUrl, { signal, cache: 'no-store' }).catch(() => {});
}

/**
 * Block until /health/ succeeds or deadline. Call before login on the live site.
 */
export async function ensureApiAwake({ timeoutMs = 90000 } = {}) {
  if (!shouldWakeDeployedApi()) return;

  const healthUrl = getApiHealthUrl();
  if (!healthUrl) return;

  const deadline = Date.now() + timeoutMs;
  let delayMs = 1200;

  while (Date.now() < deadline) {
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 20000);
      const res = await fetch(healthUrl, { signal: controller.signal, cache: 'no-store' });
      window.clearTimeout(timer);
      if (res.ok) return;
    } catch {
      // Dyno still starting — keep retrying.
    }
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    await new Promise((resolve) => {
      window.setTimeout(resolve, Math.min(delayMs, remaining));
    });
    delayMs = Math.min(Math.round(delayMs * 1.35), 5000);
  }
}
