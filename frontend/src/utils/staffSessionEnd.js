import { ROLES } from './constants';
import { getRefreshToken, getStoredUser } from './storage';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

let skipHideLogout = false;

/** Reload and bfcache must not blacklist this tab’s refresh token. */
export function noteReloadNavigation() {
  skipHideLogout = true;
  window.setTimeout(() => {
    if (document.visibilityState === 'visible') skipHideLogout = false;
  }, 1500);
}

export function shouldKeepSessionOnHide(event) {
  if (event?.persisted) return true;
  return skipHideLogout;
}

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
export function endAdminSessionOnTabClose() {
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
export function beaconStaffLogout() {
  if (isAdminSession()) {
    endAdminSessionOnTabClose();
    return;
  }
  if (!isDentistOrReceptionistSession()) return;
  const refresh = getRefreshToken();
  if (!refresh || typeof navigator === 'undefined' || !navigator.sendBeacon) return;

  const url = `${API_BASE_URL}/users/token/logout/`;
  const body = new URLSearchParams({ refresh });
  navigator.sendBeacon(url, body);
}
