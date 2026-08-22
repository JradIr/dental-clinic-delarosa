import ThemeToggle from '../../common/ThemeToggle';
import PublicBackground from '../../public/PublicBackground';
import StaffAuthFooter from '../StaffAuthFooter';
import DentistAuthBrand from './DentistAuthBrand';
import { useTheme } from '../../../hooks/useTheme';

export default function DentistAuthShell({ children }) {
  const { theme } = useTheme();

  return (
    <div className="dentist-auth-page portal-shell" data-portal="dentist" data-theme={theme}>
      <PublicBackground />
      <div className="staff-auth-theme-bar">
        <ThemeToggle />
      </div>
      <div className="dentist-auth-main">
        <div className="dentist-auth-layout">
          <DentistAuthBrand />
          <div className="dentist-auth-card">{children}</div>
        </div>
      </div>
      <StaffAuthFooter />
    </div>
  );
}
