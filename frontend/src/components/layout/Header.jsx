import { Link } from 'react-router-dom';
import { FiBell, FiMenu } from 'react-icons/fi';
import Avatar from '../common/Avatar';
import ThemeToggle from '../common/ThemeToggle';
import { useAuth } from '../../hooks/useAuth';
import { usePermission } from '../../hooks/usePermission';
import { useNotifications } from '../../hooks/useNotifications';
import { getLoginPortal, portalLoginPath } from '../../utils/storage';

export default function Header({ basePath = '', onMenuClick }) {
  const { user, logout } = useAuth();
  const { can } = usePermission();
  const { data: notifications = [] } = useNotifications();
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const handleLogout = async () => {
    const portal = getLoginPortal();
    await logout();
    window.location.href = portalLoginPath(portal) || '/';
  };

  return (
    <header
      className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-3 sm:gap-3 sm:px-4 md:px-6 md:py-4"
      style={{
        borderColor: 'var(--color-border)',
        backgroundColor: 'var(--color-surface)',
      }}
    >
      <div className="flex min-w-0 items-center gap-3">
        {onMenuClick && (
          <button
            type="button"
            className="shrink-0 rounded-lg p-2 text-clinic-muted hover:bg-clinic-50 md:hidden"
            aria-label="Open menu"
            onClick={onMenuClick}
          >
            <FiMenu className="h-5 w-5" />
          </button>
        )}
        <Avatar user={user} size="sm" className="hidden sm:block" />
        <div className="min-w-0 max-w-[9rem] sm:max-w-xs md:max-w-none">
          <div className="truncate font-semibold text-clinic-heading">{user?.full_name || user?.email}</div>
          <div className="text-caption hidden truncate capitalize sm:block">
            {user?.role_slugs?.join(', ')}
          </div>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 md:gap-3">
        <ThemeToggle />
        <Link
          to={`${basePath}/notifications`}
          className="relative rounded-lg p-2 text-clinic-muted hover:bg-clinic-50"
          aria-label="Notifications"
        >
          <FiBell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute right-1 top-1 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Link>
        <Link to={`${basePath}/profile`} className="text-link hidden text-sm sm:inline">
          Profile
        </Link>
        {can('users.create') && (
          <Link
            to={`${basePath}/users/create-staff`}
            className="text-link hidden text-sm sm:inline"
          >
            Add Staff
          </Link>
        )}
        <button type="button" className="btn-ghost btn-sm min-h-10 shrink-0 px-2 sm:px-3" onClick={handleLogout}>
          Logout
        </button>
      </div>
    </header>
  );
}
