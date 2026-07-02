import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { getPrimaryRole } from '../../utils/auth';
import { ROLES } from '../../utils/constants';

const PORTAL_LOGIN = {
  [ROLES.ADMIN]: '/admin',
  [ROLES.RECEPTIONIST]: '/receptionist',
  [ROLES.DENTIST]: '/dentist',
};

/**
 * Warn when a staff user is browsing another portal prefix (common after wrong login tab).
 */
export default function StaffPortalBanner({ rolePrefix }) {
  const { user } = useAuth();
  if (!user) return null;

  const primary = getPrimaryRole(user);
  if (!primary || primary === ROLES.USER) {
    return (
      <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        You are signed in as a <strong>patient</strong>. Staff pages require the correct portal login.{' '}
        <Link to="/login" className="font-semibold underline">
          Patient login
        </Link>
        {' · '}
        <Link to="/admin" className="font-semibold underline">
          Admin
        </Link>
      </div>
    );
  }

  const expected = `/${primary}`;
  if (rolePrefix === expected || user.is_superuser) return null;

  const loginPath = PORTAL_LOGIN[primary] || '/login';
  return (
    <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      Your account&apos;s primary role is <strong>{primary}</strong>. You are viewing the{' '}
      <strong>{rolePrefix.replace('/', '')}</strong> portal — some actions may be denied.{' '}
      <Link to={loginPath} className="font-semibold underline">
        Open the correct portal
      </Link>
    </div>
  );
}
