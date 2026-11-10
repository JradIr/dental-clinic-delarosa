import { ROLES } from './constants';
import { shouldSkipLogoutForHide } from './sessionRestore';
import { getRefreshToken, getStoredUser } from './storage';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';
const RELOAD_KEY = 'barnabas_staff_reload';

let skipHideLogout = false;

function readReloadFlag() {
  try {
    return sessionStorage.getItem(RELOAD_KEY) === '1';
  } catch {
    return false;
  }
}

let pageSwapNavigationType = '';

function navigationType() {
  return (
    pageSwapNavigationType ||
    window.navigation?.transition?.navigationType ||
    ''
  );
}

/** Remember a reload until this document actually unloads. Do not clear it on a timer. */
export function noteReloadNavigation({ persist = true } = {}) {
  skipHideLogout = true;
  if (!persist) return;
  try {
    sessionStorage.setItem(RELOAD_KEY, '1');
  } catch {
    /* sessionStorage can be blocked */
  }
}

export function shouldKeepSessionOnHide(event) {
  return shouldSkipLogoutForHide({
    persisted: Boolean(event?.persisted),
    navigationType: event?.activation?.navigationType || navigationType(),
    reloadFlag: readReloadFlag(),
    memoryFlag: skipHideLogout,
  });
}

function installReloadGuard() {
  if (typeof window === 'undefined') return;

  const arrivedByReload = performance.getEntriesByType('navigation')[0]?.type === 'reload';
  if (arrivedByReload) {
    try {
      sessionStorage.removeItem(RELOAD_KEY);
    } catch {
      /* ignore */
    }
  }

  window.navigation?.addEventListener('navigate', (event) => {
    if (event.navigationType === 'reload') noteReloadNavigation();
  });

  // pageswap runs after beforeunload and before pagehide. Reload has
  // activation.navigationType === 'reload'. A real tab close does not.
  window.addEventListener('pageswap', (event) => {
    pageSwapNavigationType = event.activation?.navigationType || '';
    if (pageSwapNavigationType === 'reload') noteReloadNavigation();
  }, true);

  window.addEventListener('keydown', (event) => {
    const key = event.key?.toLowerCase();
    if (key === 'f5' || (key === 'r' && (event.ctrlKey || event.metaKey))) {
      noteReloadNavigation();
    }
  }, true);
}

installReloadGuard();

function storedUser() {
  return getStoredUser();
}

function isAdminSession() {
  const user = storedUser();
  if (!user) return false;
  if (user.is_superuser) return true;
  return (user.role_slugs || []).includes(ROLES.ADMIN);
}

function isDentistOrReceptionistSession() {
  if (isAdminSession()) return false;
  const slugs = storedUser()?.role_slugs || [];
  return slugs.some((slug) => slug === ROLES.DENTIST || slug === ROLES.RECEPTIONIST);
}

/**
 * Admin tab close only. JSON beacon plus keepalive fetch, because the admin
 * page often drops a form-encoded sendBeacon before it finishes.
 */
export function endAdminSessionOnTabClose(event) {
  if (shouldKeepSessionOnHide(event)) return;
  if (!isAdminSession()) return;
  const refresh = getRefreshToken();
  if (!refresh) return;

  const url = `${API_BASE_URL}/users/token/logout/`;
  const payload = JSON.stringify({ refresh });

  try {
    if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
      const blob = new Blob([payload], { type: 'application/json' });
      navigator.sendBeacon(url, blob);
    }
  } catch {
    /* fetch below still runs */
  }

  try {
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
      credentials: 'same-origin',
    });
  } catch {
    /* the tab is going away */
  }
}

/** Dentist and receptionist tab close. Unchanged form-encoded beacon. */
export function beaconStaffLogout(event) {
  if (shouldKeepSessionOnHide(event)) return;
  if (isAdminSession()) {
    endAdminSessionOnTabClose(event);
    return;
  }
  if (!isDentistOrReceptionistSession()) return;
  const refresh = getRefreshToken();
  if (!refresh || typeof navigator === 'undefined' || !navigator.sendBeacon) return;

  const url = `${API_BASE_URL}/users/token/logout/`;
  const body = new URLSearchParams({ refresh });
  navigator.sendBeacon(url, body);
}
