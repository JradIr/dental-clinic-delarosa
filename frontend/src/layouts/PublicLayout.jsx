import { Outlet } from 'react-router-dom';
import PublicBackground from '../components/public/PublicBackground';
import PublicFooter from '../components/public/PublicFooter';
import PublicHeader from '../components/public/PublicHeader';
import { useTheme } from '../hooks/useTheme';

export default function PublicLayout() {
  const { theme } = useTheme();

  return (
    <div className="public-site" data-theme={theme}>
      <PublicBackground />
      <PublicHeader />
      <div className="public-site-scroll">
        <div className="public-site-main">
          <Outlet />
        </div>
        <PublicFooter />
      </div>
    </div>
  );
}
