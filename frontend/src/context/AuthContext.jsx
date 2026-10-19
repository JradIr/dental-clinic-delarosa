import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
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
import { onAuthSessionRefresh } from '../utils/authEvents';
import { ensureApiAwake, isTimeoutOrNetworkError, markApiAwake, pingApiWake, shouldWakeDeployedApi } from '../utils/apiWake';
import { ROLES } from '../utils/constants';
import { beaconStaffLogout, endAdminSessionOnTabClose } from '../utils/staffSessionEnd';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(getAccessToken()));

  const loadUser = useCallback(async () => {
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
      clearTokens();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (getAccessToken()) {
      loadUser();
    } else {
      setUser(null);
      setLoading(false);
    }
  }, [loadUser]);

  // Wake Render on the live site so the first login is less likely to time out.
  useEffect(() => {
    const controller = new AbortController();
    pingApiWake(controller.signal);
    return () => controller.abort();
  }, []);

  useEffect(() => onAuthSessionRefresh(loadUser), [loadUser]);

  // Staff only. pagehide covers tab close. Do not use visibilitychange — that fires when switching apps.
  // Admin also uses beforeunload. Dentist and receptionist stay on pagehide only.
  useEffect(() => {
    const onPageHide = (event) => {
      if (event.persisted) return;
      beaconStaffLogout();
    };
    window.addEventListener('pagehide', onPageHide);

    const stored = getStoredUser();
    const isAdmin = Boolean(
      stored?.is_superuser || stored?.role_slugs?.includes(ROLES.ADMIN),
    );
    const onBeforeUnload = () => {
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

  const login = async (email, password) => {
    const attempt = async () => {
      const { data } = await authService.login(email, password);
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
