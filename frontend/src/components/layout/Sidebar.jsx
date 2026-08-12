import { NavLink } from 'react-router-dom';
import { APP_NAME, getNavItemsForPrefix, getPortalLabel } from '../../utils/constants';
import { useAuth } from '../../hooks/useAuth';
import { usePermission } from '../../hooks/usePermission';
import { userHasRoleAccess } from '../../utils/auth';

function groupNavBySection(items) {
  const sections = [];
  const seen = new Set();

  items.forEach((item) => {
    const title = item.section || 'Menu';
    if (!seen.has(title)) {
      seen.add(title);
      sections.push({ title, items: [] });
    }
    sections.find((s) => s.title === title).items.push(item);
  });

  return sections;
}

export default function Sidebar({ basePath = '', mobileOpen = false, onClose }) {
  const { user } = useAuth();
  const { can } = usePermission();
  const navItems = getNavItemsForPrefix(basePath);

  const visibleItems = navItems
    .filter((item) => {
      if (item.role && !userHasRoleAccess(user, item.role)) return false;
      if (item.permission && !can(item.permission)) return false;
      return true;
    })
    .map((item) => ({
      ...item,
      path: `${basePath}${item.path}`,
    }));

  const sections = groupNavBySection(visibleItems);
  const useSections = sections.length > 1 || (sections[0]?.title && sections[0].title !== 'Menu');

  const asideClass = [
    'flex w-64 max-w-[85vw] flex-col border-r',
    'fixed inset-y-0 left-0 z-50 transition-transform duration-200 md:static md:max-w-none md:translate-x-0',
    'pt-[env(safe-area-inset-top,0px)]',
    mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0',
  ].join(' ');

  const linkClass = ({ isActive }) =>
    `block rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
      isActive
        ? 'portal-nav-active'
        : 'text-clinic-body portal-nav-idle hover:text-clinic-heading'
    }`;

  return (
    <aside
      className={asideClass}
      style={{
        borderColor: 'var(--portal-accent-border)',
        backgroundColor: 'var(--color-surface)',
      }}
    >
      <div className="border-b px-6 py-5" style={{ borderColor: 'var(--portal-accent-border)' }}>
        <div className="text-lg font-bold text-clinic-heading">{APP_NAME}</div>
        <div className="text-caption portal-sidebar-label mt-0.5 font-medium uppercase tracking-wide">
          {getPortalLabel(basePath)}
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto p-4">
        {useSections
          ? sections.map(({ title, items }) => (
              <div key={title} className="mb-4 last:mb-0">
                <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-wider text-clinic-subtle">
                  {title}
                </p>
                <div className="space-y-0.5">
                  {items.map((item) => (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      end={item.path.endsWith('/dashboard')}
                      onClick={onClose}
                      className={linkClass}
                    >
                      {item.label}
                    </NavLink>
                  ))}
                </div>
              </div>
            ))
          : (
              <div className="space-y-1">
                {visibleItems.map((item) => (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.path.endsWith('/dashboard')}
                    onClick={onClose}
                    className={linkClass}
                  >
                    {item.label}
                  </NavLink>
                ))}
              </div>
            )}
      </nav>
    </aside>
  );
}
