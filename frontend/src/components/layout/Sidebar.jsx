import { NavLink } from 'react-router-dom';
import { getNavItemsForPrefix } from '../../utils/constants';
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

export default function Sidebar({ basePath = '', open = false, onClose }) {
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
    'staff-sidebar flex shrink-0 flex-col overflow-hidden',
    'z-30 md:z-auto',
    'fixed inset-x-auto bottom-0 left-0 top-[var(--portal-header-height)] md:static md:inset-auto md:top-auto',
    open
      ? 'w-64 max-w-[85vw] translate-x-0'
      : 'staff-sidebar--collapsed w-64 -translate-x-full pointer-events-none md:pointer-events-auto md:w-0 md:max-w-none md:translate-x-0',
  ].join(' ');

  const linkClass = ({ isActive }) =>
    `block rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
      isActive
        ? 'portal-nav-active'
        : 'text-clinic-body portal-nav-idle hover:text-clinic-heading'
    }`;

  const handleNavClick = () => {
    if (window.matchMedia('(max-width: 767px)').matches) {
      onClose?.();
    }
  };

  return (
    <aside id="staff-sidebar" className={asideClass}>
      <div className="flex h-full w-64 shrink-0 flex-col">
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
                        onClick={handleNavClick}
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
                      onClick={handleNavClick}
                      className={linkClass}
                    >
                      {item.label}
                    </NavLink>
                  ))}
                </div>
              )}
        </nav>
      </div>
    </aside>
  );
}
