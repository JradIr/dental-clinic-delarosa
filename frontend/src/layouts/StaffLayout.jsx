import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import StaffPortalHeader from '../components/layout/StaffPortalHeader';
import StaffPortalFooter from '../components/layout/StaffPortalFooter';
import Sidebar from '../components/layout/Sidebar';
import StaffPortalBanner from '../components/staff/StaffPortalBanner';
import PublicBackground from '../components/public/PublicBackground';
import { useTheme } from '../hooks/useTheme';
import { getPortalIdFromPrefix } from '../utils/portalTheme';

export default function StaffLayout({ rolePrefix }) {
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 768px)').matches : true,
  );
  const { theme } = useTheme();
  const portalId = getPortalIdFromPrefix(rolePrefix);
  const portalSceneClass =
    rolePrefix === '/dentist'
      ? 'dentist-portal'
      : rolePrefix === '/admin'
        ? 'admin-portal'
        : 'receptionist-portal';

  const closeSidebar = () => setSidebarOpen(false);
  const toggleSidebar = () => setSidebarOpen((open) => !open);

  return (
    <div
      className={`portal-shell staff-portal ${portalSceneClass} flex h-[100dvh] max-h-[100dvh] flex-col overflow-hidden`}
      data-portal={portalId}
      data-theme={theme}
    >
      <PublicBackground />
      <StaffPortalHeader
        basePath={rolePrefix}
        menuOpen={sidebarOpen}
        onMenuClick={toggleSidebar}
      />
      <div className="relative z-[1] flex min-h-0 flex-1">
        <Sidebar basePath={rolePrefix} open={sidebarOpen} onClose={closeSidebar} />
        <button
          type="button"
          className={`staff-sidebar-backdrop${sidebarOpen ? ' is-open' : ''}`}
          aria-label="Close menu"
          aria-hidden={!sidebarOpen}
          tabIndex={sidebarOpen ? 0 : -1}
          onClick={closeSidebar}
        />
        <main className="staff-portal-main min-w-0 flex-1 overflow-x-hidden overflow-y-auto">
          <div className="staff-portal-main__content p-3 sm:p-4 md:p-6">
            <StaffPortalBanner rolePrefix={rolePrefix} />
            <Outlet />
          </div>
          <StaffPortalFooter basePath={rolePrefix} />
        </main>
      </div>
    </div>
  );
}
