import ThemeToggle from '../../common/ThemeToggle';
import BarnabasLogo from '../../public/BarnabasLogo';
import StaffAuthFooter from '../StaffAuthFooter';
import AdminAuthBackground from './AdminAuthBackground';
import { useTheme } from '../../../hooks/useTheme';

export default function AdminAuthShell({ children }) {
  const { theme } = useTheme();

  return (
    <div className="admin-auth-page portal-shell" data-portal="admin" data-theme={theme}>
      <AdminAuthBackground />
      <div className="staff-auth-theme-bar">
        <ThemeToggle />
      </div>
      <div className="admin-auth-main">
        <div className="admin-auth-stage">
          <div className="admin-auth-logo-back" aria-hidden>
            <BarnabasLogo className="public-logo-mark" decorative />
          </div>
          <div className="admin-auth-card">{children}</div>
        </div>
      </div>
      <StaffAuthFooter />
    </div>
  );
}
