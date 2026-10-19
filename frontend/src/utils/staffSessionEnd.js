import { STAFF_ROLES } from './constants';
import { getRefreshToken, getStoredUser } from './storage';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

function isStaffSession() {
  const user = getStoredUser();
  if (!user) return false;
  if (user.is_superuser) return true;
  const slugs = user.role_slugs || [];
  return slugs.some((slug) => STAFF_ROLES.includes(slug));
}

/** Tell the server to drop this staff session when the tab is actually going away. */
export function beaconStaffLogout() {
  if (!isStaffSession()) return;
  const refresh = getRefreshToken();
  if (!refresh || typeof navigator === 'undefined' || !navigator.sendBeacon) return;

  const url = `${API_BASE_URL}/users/token/logout/`;
  const body = new URLSearchParams({ refresh });
  navigator.sendBeacon(url, body);
}
