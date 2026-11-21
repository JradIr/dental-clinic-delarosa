import { useEffect, useId, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { FiCalendar, FiLogOut, FiUser } from 'react-icons/fi';
import ThemeToggle from '../components/common/ThemeToggle';
import BarnabasLogo from '../components/public/BarnabasLogo';
import PublicBackground from '../components/public/PublicBackground';
import Avatar from '../components/common/Avatar';
import PatientNotificationMenu from '../components/layout/PatientNotificationMenu';
import PatientFooter from '../components/layout/PatientFooter';
import { useTheme } from '../hooks/useTheme';
import { useAuth } from '../hooks/useAuth';
import { useLogoTransition } from '../hooks/useLogoTransition';
import { useNotifications } from '../hooks/useNotifications';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import {
  PATIENT_BOTTOM_NAV,
  PATIENT_MORE_NAV,
  PATIENT_NAV_ITEMS,
} from '../utils/constants';
import { getLoginPortal, portalLoginPath } from '../utils/storage';

function isFinePointer(event) {
  return event.pointerType === 'mouse' || event.pointerType === 'pen';
}

export default function PatientLayout() {
  const { user, logout } = useAuth();
  const { theme } = useTheme();
  const { fadeTo } = useLogoTransition();
  const { data: notifications = [] } = useNotifications();
  const [moreOpen, setMoreOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState(null);
  const online = useOnlineStatus();
  const location = useLocation();
  const accountMenuId = useId();
  const noticeMenuId = useId();
  const accountRef = useRef(null);
  const noticeRef = useRef(null);

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const onProfile = location.pathname === '/patient/profile';
  const onCalendar = location.pathname === '/patient/calendar';
  const accountOpen = openMenu === 'account';
  const noticesOpen = openMenu === 'notifications';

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
    <div
      className="portal-shell patient-portal flex h-[100dvh] max-h-[100dvh] flex-col overflow-hidden"
      data-portal="patient"
      data-theme={theme}
    >
      <PublicBackground />
      <header
        className="portal-header relative z-40 isolate shrink-0 border-b shadow-sm"
        style={{
          borderColor: 'var(--color-border)',
          backgroundColor: 'var(--color-surface)',
        }}
      >
        <div className="public-container flex items-center gap-2 sm:gap-3">
          <Link
            to="/patient/dashboard"
            className="portal-brand"
            aria-label="Barnabas Dental, go to home"
            onClick={(event) => {
              event.preventDefault();
              fadeTo('/patient/dashboard');
            }}
          >
            <div className="portal-brand-icon" aria-hidden>
              <BarnabasLogo className="public-logo-mark" decorative />
            </div>
            <span className="portal-brand-text">Barnabas Dental</span>
          </Link>
          <nav
            className="patient-portal-nav hidden min-w-0 flex-1 flex-nowrap items-center justify-center overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] lg:flex [&::-webkit-scrollbar]:hidden"
            aria-label="Primary"
          >
            {PATIENT_NAV_ITEMS.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  `flex shrink-0 items-center whitespace-nowrap rounded-lg px-2 py-1.5 text-sm font-medium transition-colors lg:px-3 ${
                    isActive
                      ? 'portal-nav-active'
                      : 'text-clinic-muted portal-nav-idle hover:text-clinic-heading'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex shrink-0 flex-nowrap items-center gap-1 sm:gap-2">
            <ThemeToggle />
            <Link
              to="/patient/calendar"
              className={`portal-header-icon${onCalendar ? ' is-active' : ''}`}
              aria-label="Calendar"
              aria-current={onCalendar ? 'page' : undefined}
            >
              <FiCalendar className="h-5 w-5" />
            </Link>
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
            />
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
                    to="/patient/profile"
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

      <div className="patient-portal-scroll">
        {!online && (
          <div className="border-b border-amber-200 bg-amber-50 px-3 py-2 text-center text-xs text-amber-800 sm:px-4 sm:text-sm">
            You are offline. Some features may be unavailable.
          </div>
        )}

        <main className="portal-main">
          <Outlet />
        </main>
        <PatientFooter />
      </div>

      <nav className="nav-bottom" aria-label="Primary">
        <div className="mx-auto flex max-w-lg items-stretch justify-around px-1">
          {PATIENT_BOTTOM_NAV.map((item) => {
            if (item.path === 'more') {
              return (
                <button
                  key="more"
                  type="button"
                  onClick={() => setMoreOpen(true)}
                  className="nav-bottom__item text-clinic-muted"
                >
                  <span>More</span>
                </button>
              );
            }
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  `nav-bottom__item ${
                    isActive ? 'font-semibold text-clinic-500' : 'text-clinic-muted'
                  }`
                }
              >
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>

      {moreOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/40"
            onClick={() => setMoreOpen(false)}
            aria-label="Close menu"
          />
          <div
            className="more-sheet absolute bottom-0 left-0 right-0 rounded-t-2xl p-4 shadow-xl"
            style={{ backgroundColor: 'var(--color-surface)' }}
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 className="font-semibold text-clinic-heading">More</h3>
              <button type="button" className="btn-ghost btn-sm min-h-10" onClick={() => setMoreOpen(false)}>
                Close
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {PATIENT_MORE_NAV.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setMoreOpen(false)}
                  className="flex min-h-12 items-center justify-center rounded-xl border border-clinic-100 px-3 py-3 text-sm font-medium text-clinic-heading hover:bg-clinic-50 sm:px-4"
                >
                  <span className="min-w-0 truncate">{item.label}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
