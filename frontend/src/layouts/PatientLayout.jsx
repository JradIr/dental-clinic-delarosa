import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  FiBell,
  FiCalendar,
  FiClipboard,
  FiClock,
  FiCreditCard,
  FiHome,
  FiMenu,
  FiPlusCircle,
  FiUser,
} from 'react-icons/fi';
import ThemeToggle from '../components/common/ThemeToggle';
import { useTheme } from '../hooks/useTheme';
import { useAuth } from '../hooks/useAuth';
import { useNotifications } from '../hooks/useNotifications';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import {
  APP_NAME,
  PATIENT_BOTTOM_NAV,
  PATIENT_MORE_NAV,
  PATIENT_NAV_ITEMS,
} from '../utils/constants';
import { getLoginPortal, portalLoginPath } from '../utils/storage';

const NAV_ICONS = {
  home: FiHome,
  'calendar-plus': FiPlusCircle,
  calendar: FiCalendar,
  clipboard: FiClipboard,
  'credit-card': FiCreditCard,
  clock: FiClock,
  bell: FiBell,
  user: FiUser,
  menu: FiMenu,
};

function NavIcon({ name, className }) {
  const Icon = NAV_ICONS[name] || FiHome;
  return <Icon className={className} />;
}

export default function PatientLayout() {
  const { user, logout } = useAuth();
  const { theme } = useTheme();
  const { data: notifications = [] } = useNotifications();
  const [moreOpen, setMoreOpen] = useState(false);
  const online = useOnlineStatus();

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const handleLogout = async () => {
    const portal = getLoginPortal();
    await logout();
    window.location.href = portalLoginPath(portal) || '/';
  };

  return (
    <div
      className="portal-shell flex min-h-screen min-h-[100dvh] flex-col overflow-x-clip"
      data-portal="patient"
      data-theme={theme}
      style={{ background: 'var(--gradient-page)' }}
    >
      <div className="portal-accent-bar" />
      <header
        className="portal-header sticky top-0 z-40 border-b shadow-sm"
        style={{
          borderColor: 'var(--color-border)',
          backgroundColor: 'var(--color-surface)',
        }}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:px-4 sm:py-3">
          <div className="min-w-0 flex-1">
            <strong className="block truncate text-sm text-clinic-heading sm:text-base md:text-lg">
              {APP_NAME}
            </strong>
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2 md:gap-3">
            <ThemeToggle />
            <Link
              to="/patient/notifications"
              className="relative flex h-10 w-10 items-center justify-center rounded-lg text-clinic-muted hover:bg-clinic-50"
              aria-label="Notifications"
            >
              <FiBell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Link>
            <span className="hidden max-w-[160px] truncate text-sm text-clinic-muted lg:inline">
              {user?.full_name || user?.email}
            </span>
            <button
              type="button"
              className="btn-ghost btn-sm min-h-10 px-2 sm:px-3"
              onClick={handleLogout}
            >
              Logout
            </button>
          </div>
        </div>

        <nav className="mx-auto hidden max-w-6xl gap-1 overflow-x-auto px-4 pb-3 [-ms-overflow-style:none] [scrollbar-width:none] md:flex [&::-webkit-scrollbar]:hidden">
          {PATIENT_NAV_ITEMS.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-medium transition-colors lg:px-3 ${
                  isActive
                    ? 'portal-nav-active'
                    : 'text-clinic-muted portal-nav-idle hover:text-clinic-heading'
                }`
              }
            >
              <NavIcon name={item.icon} className="h-4 w-4" />
              <span className="hidden lg:inline">{item.label}</span>
              <span className="lg:hidden">{item.label.split(' ')[0]}</span>
              {item.badge && unreadCount > 0 && (
                <span className="rounded-full bg-red-500 px-1.5 text-[10px] text-white">
                  {unreadCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
      </header>

      {!online && (
        <div className="border-b border-amber-200 bg-amber-50 px-3 py-2 text-center text-xs text-amber-800 sm:px-4 sm:text-sm">
          You are offline. Some features may be unavailable until connection is restored.
        </div>
      )}

      <main className="portal-main flex-1">
        <Outlet />
      </main>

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
                  <FiMenu className="h-5 w-5" />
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
                <NavIcon name={item.icon} className="h-5 w-5" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>

      {moreOpen && (
        <div className="fixed inset-0 z-[60] md:hidden">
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
                  className="flex min-h-12 items-center gap-2 rounded-xl border border-clinic-100 px-3 py-3 text-sm font-medium text-clinic-heading hover:bg-clinic-50 sm:px-4"
                >
                  <NavIcon name={item.icon} className="h-5 w-5 shrink-0 text-clinic-500" />
                  <span className="min-w-0 truncate">{item.label}</span>
                  {item.badge && unreadCount > 0 && (
                    <span className="ml-auto rounded-full bg-red-500 px-1.5 text-[10px] text-white">
                      {unreadCount}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
