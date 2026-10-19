import { DASHBOARD_PATHS, ROLES, STAFF_ROLES } from './constants.js';

/**
 * Chrome toolbar Refresh and F5 fire pagehide. Skip logout only for a reload
 * or bfcache restore. A real tab close has none of these signals.
 */
export function shouldSkipLogoutForHide({
  persisted = false,
  navigationType = '',
  reloadFlag = false,
  memoryFlag = false,
} = {}) {
  if (persisted) return true;
  if (reloadFlag) return true;
  if (navigationType === 'reload') return true;
  return Boolean(memoryFlag);
}

/** Staff URLs stay on that portal's login. Patient and unknown routes use /login. */
export function loginPathForUnauthenticated(pathname, portal) {
  const path = pathname || '';
  if (path.startsWith('/admin')) return '/admin';
  if (path.startsWith('/dentist')) return '/dentist';
  if (path.startsWith('/receptionist')) return '/receptionist';
  if (path.startsWith('/patient') || path.startsWith('/patien')) return '/login';
  if (portal === 'admin' || portal === 'dentist' || portal === 'receptionist') {
    return `/${portal}`;
  }
  return '/login';
}

/** A tab with a refresh token can be restored even when the access token is missing or expired. */
export function shouldRestoreSession(refreshToken) {
  return Boolean(refreshToken);
}

/**
 * Reload with an expired access token keeps the staff session when refresh works.
 * Only an invalid or blacklisted refresh really signs the tab out.
 * A failed /users/me/ or a network blip must not clear tokens.
 */
export function refreshFailureClearsSession(error) {
  const status = error?.response?.status;
  return status === 401 || status === 400;
}

export function tabIsStaffSession(portal, user) {
  if (STAFF_ROLES.includes(portal)) return true;
  if (user?.is_superuser) return true;
  return (user?.role_slugs || []).some((role) => STAFF_ROLES.includes(role));
}

/** Patient /login should send this tab back to its own staff dashboard. */
export function staffDashboardForTab(portal, user) {
  if (!tabIsStaffSession(portal, user)) return null;
  if (STAFF_ROLES.includes(portal)) return DASHBOARD_PATHS[portal];
  if (user?.is_superuser) return DASHBOARD_PATHS[ROLES.ADMIN];
  const slug = (user?.role_slugs || []).find((role) => STAFF_ROLES.includes(role));
  return slug ? DASHBOARD_PATHS[slug] : null;
}
