import ThemeToggle from '../../common/ThemeToggle';
import PublicBackground from '../../public/PublicBackground';
import StaffAuthFooter from '../StaffAuthFooter';
import ReceptionistAuthBrand from './ReceptionistAuthBrand';
import { useTheme } from '../../../hooks/useTheme';

export default function ReceptionistAuthShell({ children }) {
  const { theme } = useTheme();

  return (
    <div
      className="receptionist-auth-page portal-shell"
      data-portal="receptionist"
      data-theme={theme}
    >
      <PublicBackground />
      <div className="staff-auth-theme-bar">
        <ThemeToggle />
      </div>
      <div className="receptionist-auth-main">
        <div className="receptionist-auth-layout">
          <ReceptionistAuthBrand />
          <div className="receptionist-auth-card">{children}</div>
        </div>
      </div>
      <StaffAuthFooter />
    </div>
  );
}
