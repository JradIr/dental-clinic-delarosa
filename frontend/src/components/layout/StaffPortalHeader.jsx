import { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FiCalendar, FiLogOut, FiMenu, FiUser, FiX } from 'react-icons/fi';
import ThemeToggle from '../common/ThemeToggle';
import BarnabasLogo from '../public/BarnabasLogo';
import Avatar from '../common/Avatar';
import PatientNotificationMenu from './PatientNotificationMenu';
import StaffHeaderSearch from './StaffHeaderSearch';
import { useAuth } from '../../hooks/useAuth';
import { useLogoTransition } from '../../hooks/useLogoTransition';
import { useNotifications } from '../../hooks/useNotifications';
import { usePermission } from '../../hooks/usePermission';
import { getPrimaryRole } from '../../utils/auth';
import { ROLES, STAFF_ROLES } from '../../utils/constants';
import { getLoginPortal, portalLoginPath } from '../../utils/storage';

const STAFF_ROLE_LABELS = {
  [ROLES.ADMIN]: 'Admin',
  [ROLES.DENTIST]: 'Dentist',
  [ROLES.RECEPTIONIST]: 'Receptionist',
};

function isFinePointer(event) {
  return event.pointerType === 'mouse' || event.pointerType === 'pen';
}

export default function StaffPortalHeader({
  basePath = '/receptionist',
  onMenuClick,
  menuOpen = false,
}) {
  const { user, logout } = useAuth();
  const { fadeTo } = useLogoTransition();
  const { can } = usePermission();
  const { data: notifications = [] } = useNotifications();
  const [openMenu, setOpenMenu] = useState(null);
  const location = useLocation();
  const accountMenuId = useId();
  const noticeMenuId = useId();
  const accountRef = useRef(null);
  const noticeRef = useRef(null);

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const profilePath = `${basePath}/profile`;
  const schedulePath = `${basePath}/schedule`;
  const onProfile = location.pathname === profilePath;
  const onSchedule = location.pathname === schedulePath;
  const accountOpen = openMenu === 'account';
  const noticesOpen = openMenu === 'notifications';
  const primaryRole = getPrimaryRole(user);
  const roleLabel =
    primaryRole && STAFF_ROLES.includes(primaryRole)
      ? STAFF_ROLE_LABELS[primaryRole]
      : '';

  useEffect(() => {
    setOpenMenu(null);
  }, [location.pathname]);

  useEffect(() => {
    if (!openMenu) return undefined;

    const onPointerDown = (event) => {
      const inAccount = accountRef.current?.contains(event.target);
      const inNotices = noticeRef.current?.contains(event.target);
      if (!inAccount && !inNotices) setOpenMenu(null);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpenMenu(null);
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenu]);

  const handleLogout = async () => {
    const portal = getLoginPortal();
    await logout();
    window.location.href = portalLoginPath(portal) || '/';
  };

  return (
    <header
      className="portal-header sticky top-0 z-40 isolate shrink-0 border-b shadow-sm"
      style={{
        borderColor: 'var(--color-border)',
        backgroundColor: 'var(--color-surface)',
      }}
    >
      <div className="flex items-center gap-2 px-3 sm:gap-3 sm:px-4 md:px-6">
        {onMenuClick && (
          <button
            type="button"
            className={`portal-header-icon shrink-0${menuOpen ? ' is-active' : ''}`}
            aria-label={menuOpen ? 'Collapse menu' : 'Open menu'}
            aria-expanded={menuOpen}
            aria-controls="staff-sidebar"
            onClick={onMenuClick}
          >
            {menuOpen ? <FiX className="h-5 w-5" /> : <FiMenu className="h-5 w-5" />}
          </button>
        )}
        <Link
          to={`${basePath}/dashboard`}
          className="portal-brand"
          aria-label="Barnabas Dental, go to dashboard"
          onClick={(event) => {
            event.preventDefault();
            fadeTo(`${basePath}/dashboard`);
          }}
        >
          <div className="portal-brand-icon" aria-hidden>
            <BarnabasLogo className="public-logo-mark" decorative />
          </div>
          <span className="portal-brand-text">Barnabas Dental</span>
        </Link>
        <StaffHeaderSearch basePath={basePath} onFocus={() => setOpenMenu(null)} />
        <div className="flex shrink-0 flex-nowrap items-center gap-1 sm:gap-2">
          <ThemeToggle />
          {can('appointments.view') && (
            <Link
              to={schedulePath}
              className={`portal-header-icon${onSchedule ? ' is-active' : ''}`}
              aria-label="Schedule"
              aria-current={onSchedule ? 'page' : undefined}
            >
              <FiCalendar className="h-5 w-5" />
            </Link>
          )}
          <PatientNotificationMenu
            ref={noticeRef}
            open={noticesOpen}
            onToggle={() =>
              setOpenMenu((current) => (current === 'notifications' ? null : 'notifications'))
            }
            onClose={() => setOpenMenu(null)}
            menuId={noticeMenuId}
            notifications={notifications}
            unreadCount={unreadCount}
            viewAllTo={`${basePath}/notifications`}
            portalPrefix={basePath}
          />
          {roleLabel ? <span className="portal-account-role">{roleLabel}</span> : null}
          <div
            className="portal-account"
            ref={accountRef}
            onPointerEnter={(event) => {
              if (isFinePointer(event)) setOpenMenu('account');
            }}
            onPointerLeave={(event) => {
              if (!isFinePointer(event)) return;
              setOpenMenu((current) => (current === 'account' ? null : current));
            }}
          >
            <button
              type="button"
              className="portal-account-trigger"
              aria-label={user?.full_name ? `${user.full_name} account menu` : 'Account menu'}
              aria-haspopup="menu"
              aria-expanded={accountOpen}
              aria-controls={accountMenuId}
              onClick={() =>
                setOpenMenu((current) => (current === 'account' ? null : 'account'))
              }
            >
              <Avatar user={user} size="header" />
            </button>
            {accountOpen && (
              <div
                id={accountMenuId}
                className="portal-account-menu"
                role="menu"
                aria-label="Account"
              >
                {(user?.full_name || user?.email) && (
                  <div className="portal-account-identity">
                    {user?.full_name && (
                      <span className="portal-account-name">{user.full_name}</span>
                    )}
                    {user?.email && (
                      <span className="portal-account-email">{user.email}</span>
                    )}
                  </div>
                )}
                <hr className="portal-account-divider" />
                <Link
                  to={profilePath}
                  role="menuitem"
                  className="portal-account-item"
                  aria-current={onProfile ? 'page' : undefined}
                  onClick={() => setOpenMenu(null)}
                >
                  <FiUser className="h-4 w-4 shrink-0" />
                  Profile
                </Link>
                <button
                  type="button"
                  role="menuitem"
                  className="portal-account-item portal-account-item--logout"
                  onClick={handleLogout}
                >
                  <FiLogOut className="h-4 w-4 shrink-0" />
                  Logout
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
