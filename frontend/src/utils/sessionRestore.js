import { DASHBOARD_PATHS, ROLES, STAFF_ROLES } from './constants.js';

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
