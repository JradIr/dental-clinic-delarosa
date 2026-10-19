import { isClinicStaff } from './permissions';
import { refreshAccessToken } from './sessionRefresh';

const HEARTBEAT_MS = 4 * 60 * 1000;

export function isStaffKeepAliveUser(user) {
  if (!user) return false;
  if (user.is_superuser) return true;
  return isClinicStaff(user);
}

/**
 * Refresh the staff access token and last_active_at while this tab exists.
 * Freeze pauses it. Resume and pageshow refresh immediately, including a background tab.
 * Do not use visibilitychange.
 */
export function startStaffSessionHeartbeat() {
  let timer = 0;
  let stopped = false;
  let running = false;

  const tick = async () => {
    if (stopped || running) return;
    running = true;
    try {
      await refreshAccessToken();
    } catch {
      /* a blip must not sign this tab out */
    } finally {
      running = false;
    }
  };

  const start = () => {
    if (stopped || timer) return;
    timer = window.setInterval(tick, HEARTBEAT_MS);
  };

  const pause = () => {
    if (!timer) return;
    window.clearInterval(timer);
    timer = 0;
  };

  const onFreeze = () => pause();
  const onResume = () => {
    start();
    tick();
  };

  const onPageShow = () => {
    start();
    tick();
  };

  start();
  document.addEventListener('freeze', onFreeze);
  document.addEventListener('resume', onResume);
  window.addEventListener('pageshow', onPageShow);

  return () => {
    stopped = true;
    pause();
    document.removeEventListener('freeze', onFreeze);
    document.removeEventListener('resume', onResume);
    window.removeEventListener('pageshow', onPageShow);
  };
}
