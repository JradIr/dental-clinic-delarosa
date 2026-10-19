import { LOGIN_PATHS } from './constants';
import { migrateSharedAuthKeys } from './tabAuth';

const ACCESS_KEY = 'barnabas_access_token';
const REFRESH_KEY = 'barnabas_refresh_token';
const USER_KEY = 'barnabas_user';
const PORTAL_KEY = 'barnabas_login_portal';
const AUTH_NOTICE_KEY = 'barnabas_tab_auth_notice';
const TAB_AUTH_KEYS = [REFRESH_KEY, USER_KEY, PORTAL_KEY];

export const TAB_AUTH_NOTICE =
  'Another tab signed in as a different account. Sign in again in this tab.';

function sessionBag() {
  return {
    get: (key) => sessionStorage.getItem(key),
    set: (key, value) => sessionStorage.setItem(key, value),
    delete: (key) => sessionStorage.removeItem(key),
  };
}

function localBag() {
  return {
    get: (key) => localStorage.getItem(key),
    set: (key, value) => localStorage.setItem(key, value),
    delete: (key) => localStorage.removeItem(key),
  };
}

if (typeof sessionStorage !== 'undefined' && typeof localStorage !== 'undefined') {
  migrateSharedAuthKeys(sessionBag(), localBag(), TAB_AUTH_KEYS);
}

function dropSharedAuth() {
  TAB_AUTH_KEYS.forEach((key) => localStorage.removeItem(key));
}

// Each tab keeps its own access token, refresh token, user, and portal.
export const getAccessToken = () => sessionStorage.getItem(ACCESS_KEY);
export const getRefreshToken = () => sessionStorage.getItem(REFRESH_KEY);

export const setTokens = (access, refresh) => {
  sessionStorage.setItem(ACCESS_KEY, access);
  if (refresh) sessionStorage.setItem(REFRESH_KEY, refresh);
  dropSharedAuth();
};

export const clearTokens = () => {
  sessionStorage.removeItem(ACCESS_KEY);
  sessionStorage.removeItem(REFRESH_KEY);
  sessionStorage.removeItem(USER_KEY);
  sessionStorage.removeItem(PORTAL_KEY);
  dropSharedAuth();
};

export const getStoredUser = () => {
  const raw = sessionStorage.getItem(USER_KEY);
  return raw ? JSON.parse(raw) : null;
};

export const setStoredUser = (user) => {
  sessionStorage.setItem(USER_KEY, JSON.stringify(user));
  dropSharedAuth();
};

export const setLoginPortal = (role) => {
  sessionStorage.setItem(PORTAL_KEY, role);
  dropSharedAuth();
};

export const getLoginPortal = () => sessionStorage.getItem(PORTAL_KEY);

export const setTabAuthNotice = (message = TAB_AUTH_NOTICE) => {
  sessionStorage.setItem(AUTH_NOTICE_KEY, message);
};

export const consumeTabAuthNotice = () => {
  const message = sessionStorage.getItem(AUTH_NOTICE_KEY);
  if (message) sessionStorage.removeItem(AUTH_NOTICE_KEY);
  return message || '';
};

const WELCOME_TIP_KEY = 'barnabas_patient_welcome_dismissed';

export const isWelcomeTipDismissed = () => localStorage.getItem(WELCOME_TIP_KEY) === '1';

export const dismissWelcomeTip = () => localStorage.setItem(WELCOME_TIP_KEY, '1');

export const portalLoginPath = (role) => LOGIN_PATHS[role] || '/';

/** Where to send unauthenticated users based on the route they tried to open. */
export const getUnauthenticatedLoginPath = (pathname) => {
  if (pathname.startsWith('/patient') || pathname.startsWith('/patien')) {
    return LOGIN_PATHS.user;
  }
  const portal = getLoginPortal();
  return portal ? portalLoginPath(portal) : LOGIN_PATHS.user;
};
