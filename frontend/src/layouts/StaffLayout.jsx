import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Header from '../components/layout/Header';
import Sidebar from '../components/layout/Sidebar';
import StaffPortalBanner from '../components/staff/StaffPortalBanner';
import { useTheme } from '../hooks/useTheme';
import { getPortalIdFromPrefix } from '../utils/portalTheme';

export default function StaffLayout({ rolePrefix }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { theme } = useTheme();
  const portalId = getPortalIdFromPrefix(rolePrefix);

  return (
    <div
      className="portal-shell flex min-h-screen min-h-[100dvh] flex-col overflow-x-clip"
      data-portal={portalId}
      data-theme={theme}
    >
      <div className="portal-accent-bar" />
      <div className="flex min-h-0 flex-1">
        <Sidebar
          basePath={rolePrefix}
          mobileOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />
        {sidebarOpen && (
          <button
            type="button"
            className="fixed inset-0 z-40 bg-black/40 md:hidden"
            aria-label="Close menu"
            onClick={() => setSidebarOpen(false)}
          />
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <Header basePath={rolePrefix} onMenuClick={() => setSidebarOpen(true)} />
          <main
            className="flex-1 overflow-auto p-3 sm:p-4 md:p-6"
            style={{ background: 'var(--gradient-page)' }}
          >
            <StaffPortalBanner rolePrefix={rolePrefix} />
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
