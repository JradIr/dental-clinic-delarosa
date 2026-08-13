import ThemeToggle from '../../common/ThemeToggle';
import { useTheme } from '../../../hooks/useTheme';

export default function ReceptionistAuthShell({ children }) {
  const { theme } = useTheme();

  return (
    <div className="receptionist-auth-page portal-shell" data-portal="receptionist" data-theme={theme}>
      <div className="staff-auth-theme-bar">
        <ThemeToggle showLabel />
      </div>
      <div className="receptionist-auth-card">{children}</div>
    </div>
  );
}
