import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { authService } from '../services';
import { getDashboardPath } from '../utils/auth';
import {
  clearTokens,
  getAccessToken,
  getLoginPortal,
  getRefreshToken,
  getStoredUser,
  portalLoginPath,
  setStoredUser,
  setTabAuthNotice,
  setTokens,
} from '../utils/storage';
import { accountsMatch } from '../utils/tabAuth';
import { shouldRestoreSession } from '../utils/sessionRestore';
import { refreshAccessToken } from '../utils/sessionRefresh';
import { onAuthSessionRefresh } from '../utils/authEvents';
import { ensureApiAwake, isTimeoutOrNetworkError, markApiAwake, pingApiWake, shouldWakeDeployedApi } from '../utils/apiWake';
import { ROLES } from '../utils/constants';
import {
  beaconStaffLogout,
  endAdminSessionOnTabClose,
  noteReloadNavigation,
  shouldKeepSessionOnHide,
} from '../utils/staffSessionEnd';
import { isStaffKeepAliveUser, startStaffSessionHeartbeat } from '../utils/staffSessionHeartbeat';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(getAccessToken() || getRefreshToken()));
  const restoreFlight = useRef(null);

  const loadUser = useCallback(() => {
    if (restoreFlight.current) return restoreFlight.current;

    const run = (async () => {
      const refresh = getRefreshToken();
      if (shouldRestoreSession(refresh)) {
        const refreshed = await refreshAccessToken();
        if (!refreshed.ok) {
          if (refreshed.rejected) {
            clearTokens();
            setUser(null);
          } else if (getStoredUser()) {
            setUser(getStoredUser());
          }
          return;
        }
      } else if (!getAccessToken()) {
        setUser(null);
        return;
      }

      try {
        const previous = getStoredUser();
        const { data } = await authService.getMe();
        if (previous && !accountsMatch(previous, data)) {
          const portal = getLoginPortal();
          clearTokens();
          setTabAuthNotice();
          setUser(null);
          window.location.replace(portalLoginPath(portal) || '/');
          return;
        }
        setUser(data);
        setStoredUser(data);
      } catch {
        // A failed /me must not wipe a still-valid refresh token or this tab’s portal.
        const stored = getStoredUser();
        if (stored && getRefreshToken()) setUser(stored);
        else setUser(null);
      }
    })();

    restoreFlight.current = run.finally(() => {
      restoreFlight.current = null;
      setLoading(false);
    });
    return restoreFlight.current;
  }, []);

  useEffect(() => {
    loadUser();
    const onPageShow = () => {
      loadUser();
    };
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, [loadUser]);

  // Wake Render on the live site so the first login is less likely to time out.
  useEffect(() => {
    const controller = new AbortController();
    pingApiWake(controller.signal);
    return () => controller.abort();
  }, []);

  useEffect(() => onAuthSessionRefresh(loadUser), [loadUser]);

  // Keep a staff tab signed in while it is open, including in the background.
  // Patients are not pinged. Freeze pauses the timer if the browser discards the tab.
  useEffect(() => {
    if (!isStaffKeepAliveUser(user)) return undefined;
    return startStaffSessionHeartbeat();
  }, [user]);

  // Reload must not blacklist the refresh token. visibilitychange must not log anyone out.
  useEffect(() => {
    const onNavigate = (event) => {
      if (event.navigationType === 'reload') noteReloadNavigation();
    };
    const onKeyDown = (event) => {
      const key = event.key?.toLowerCase();
      if (key === 'f5' || (key === 'r' && (event.ctrlKey || event.metaKey))) {
        noteReloadNavigation({ persist: false });
      }
    };
    window.navigation?.addEventListener('navigate', onNavigate);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.navigation?.removeEventListener('navigate', onNavigate);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  // Staff only. pagehide covers tab close. Do not use visibilitychange — that fires when switching apps.
  // Admin also uses beforeunload. Dentist and receptionist stay on pagehide only.
  useEffect(() => {
    const onPageHide = (event) => {
      if (shouldKeepSessionOnHide(event)) return;
      beaconStaffLogout();
    };
    window.addEventListener('pagehide', onPageHide);

    const stored = getStoredUser();
    const isAdmin = Boolean(
      stored?.is_superuser || stored?.role_slugs?.includes(ROLES.ADMIN),
    );
    const onBeforeUnload = () => {
      if (shouldKeepSessionOnHide()) return;
      endAdminSessionOnTabClose();
    };
    if (isAdmin) window.addEventListener('beforeunload', onBeforeUnload);

    return () => {
      window.removeEventListener('pagehide', onPageHide);
      if (isAdmin) window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [user]);

  // Safety: never leave auth in loading state forever
  useEffect(() => {
    if (!loading) return undefined;
    const timer = window.setTimeout(() => setLoading(false), 20000);
    return () => window.clearTimeout(timer);
  }, [loading]);

  const login = async (email, password, extras = {}) => {
    const attempt = async () => {
      const { data } = await authService.login(email, password, extras);
      setTokens(data.access, data.refresh);
      setUser(data.user);
      setStoredUser(data.user);
      markApiAwake();
      return data.user;
    };

    try {
      // Warm path: no health wait — sign in immediately.
      return await attempt();
    } catch (err) {
      if (!isTimeoutOrNetworkError(err) || !shouldWakeDeployedApi()) {
        throw err;
      }
      // Cold path: wake Render, then retry once.
      await ensureApiAwake({ timeoutMs: 35000 });
      return attempt();
    }
  };

  const loginWithGoogle = async (credential) => {
    const attempt = async () => {
      const { data } = await authService.googleLogin(credential);
      setTokens(data.access, data.refresh);
      setUser(data.user);
      setStoredUser(data.user);
      markApiAwake();
      return data.user;
    };

    try {
      return await attempt();
    } catch (err) {
      if (!isTimeoutOrNetworkError(err) || !shouldWakeDeployedApi()) {
        throw err;
      }
      await ensureApiAwake({ timeoutMs: 35000 });
      return attempt();
    }
  };

  const register = async (formData) => {
    const { data } = await authService.register(formData);
    return data;
  };

  const logout = async () => {
    const refresh = getRefreshToken();
    try {
      if (refresh) await authService.logout(refresh);
    } finally {
      clearTokens();
      setUser(null);
    }
  };

  const forgotPassword = (email) => authService.forgotPassword(email);
  const resetPassword = (data) => authService.resetPassword(data);
  const changePassword = (data) => authService.changePassword(data);

  const value = useMemo(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      login,
      loginWithGoogle,
      register,
      logout,
      forgotPassword,
      resetPassword,
      changePassword,
      refreshUser: loadUser,
      dashboardPath: getDashboardPath(user),
    }),
    [user, loading, loadUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuthContext = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuthContext must be used within AuthProvider');
  return ctx;
};
