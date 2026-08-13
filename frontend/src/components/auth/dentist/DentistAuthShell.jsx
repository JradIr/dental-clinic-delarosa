import ThemeToggle from '../../common/ThemeToggle';
import { useTheme } from '../../../hooks/useTheme';

export default function DentistAuthShell({ children }) {
  const { theme } = useTheme();

  return (
    <div className="dentist-auth-page portal-shell" data-portal="dentist" data-theme={theme}>
      <div className="staff-auth-theme-bar">
        <ThemeToggle showLabel />
      </div>
      <div className="dentist-auth-card">{children}</div>
    </div>
  );
}
