import ThemeToggle from '../../common/ThemeToggle';
import { useTheme } from '../../../hooks/useTheme';

export default function AdminAuthShell({ children }) {
  const { theme } = useTheme();

  return (
    <div className="admin-auth-page portal-shell" data-portal="admin" data-theme={theme}>
      <div className="staff-auth-theme-bar">
        <ThemeToggle showLabel />
      </div>
      <div className="admin-auth-card">{children}</div>
    </div>
  );
}
