import { useEffect } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { useAuth } from '../hooks/useAuth';
import { getSafeDashboardPath, userHasRoleAccess } from '../utils/auth';
import { clearTokens, getLoginPortal, portalLoginPath, setTabAuthNotice } from '../utils/storage';

/**
 * @param {string | string[]} roles - Allowed role slug(s): admin | dentist | receptionist | user
 */
export default function RoleProtectedRoute({ roles }) {
  const { user, loading } = useAuth();
  const allowed = Array.isArray(roles) ? roles : [roles];
  const portal = getLoginPortal();
  const portalTakenOver = Boolean(
    user && portal && allowed.includes(portal) && !userHasRoleAccess(user, portal),
  );

  useEffect(() => {
    if (!portalTakenOver) return;
    const dest = portalLoginPath(portal);
    clearTokens();
    setTabAuthNotice();
    window.location.replace(dest);
  }, [portalTakenOver, portal]);

  if (loading || portalTakenOver) return <LoadingSpinner fullPage label="Checking access..." />;

  if (!userHasRoleAccess(user, roles)) {
    const target = getSafeDashboardPath(user);
    return <Navigate to={target || '/unauthorized'} replace />;
  }

  return <Outlet />;
}
