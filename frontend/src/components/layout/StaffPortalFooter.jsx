import { Link } from 'react-router-dom';
import {
  FaFacebookF,
  FaInstagram,
  FaTiktok,
  FaYoutube,
} from 'react-icons/fa';
import BarnabasLogo from '../public/BarnabasLogo';
import { CLINIC_SOCIAL_LINKS } from '../../config/publicContent';
import { usePermission } from '../../hooks/usePermission';
import { getPortalLabel } from '../../utils/constants';

const PORTAL_FOOTERS = {
  '/dentist': {
    tag: 'Every visit can encourage.',
    links: [
      { path: '/dashboard', label: 'Dashboard' },
      { path: '/schedule', label: "Today's schedule", permission: 'appointments.view' },
      { path: '/appointments', label: 'Appointments', permission: 'appointments.view' },
      { path: '/patients', label: 'Patients', permission: 'patients.view' },
      { path: '/reports', label: 'Reports', permission: 'reports.view' },
    ],
  },
  '/receptionist': {
    tag: 'The first smile they meet.',
    links: [
      { path: '/dashboard', label: 'Dashboard' },
      { path: '/appointments/book', label: 'Book', permission: 'appointments.create' },
      { path: '/schedule', label: 'Schedule', permission: 'appointments.view' },
      { path: '/patients', label: 'Patients', permission: 'patients.view' },
      { path: '/billing', label: 'Billing', permission: 'billing.view' },
      { path: '/waiting-list', label: 'Waiting list', permission: 'appointments.view' },
    ],
  },
  '/admin': {
    tag: 'Keep the clinic running with care.',
    links: [
      { path: '/dashboard', label: 'Dashboard' },
      { path: '/reports', label: 'Reports', permission: 'reports.view' },
      { path: '/users', label: 'Accounts', permission: 'users.view' },
      { path: '/settings', label: 'Settings', permission: 'settings.view' },
      { path: '/appointments', label: 'Appointments', permission: 'appointments.view' },
      { path: '/billing', label: 'Billing', permission: 'billing.view' },
    ],
  },
};

const SOCIAL = [
  { href: CLINIC_SOCIAL_LINKS.facebook, label: 'Facebook', Icon: FaFacebookF },
  { href: CLINIC_SOCIAL_LINKS.instagram, label: 'Instagram', Icon: FaInstagram },
  { href: CLINIC_SOCIAL_LINKS.youtube, label: 'YouTube', Icon: FaYoutube },
  { href: CLINIC_SOCIAL_LINKS.tiktok, label: 'TikTok', Icon: FaTiktok },
];

export default function StaffPortalFooter({ basePath = '/receptionist' }) {
  const year = new Date().getFullYear();
  const { can } = usePermission();
  const copy = PORTAL_FOOTERS[basePath] || PORTAL_FOOTERS['/receptionist'];
  const portalLabel = getPortalLabel(basePath);
  const links = copy.links.filter((item) => !item.permission || can(item.permission));

  return (
    <footer className="staff-portal-footer">
      <div className="staff-portal-footer-inner">
        <div className="staff-portal-footer-top">
          <Link to={`${basePath}/dashboard`} className="staff-portal-footer-brand">
            <div className="staff-portal-footer-mark" aria-hidden>
              <BarnabasLogo className="public-logo-mark" decorative />
            </div>
            <div>
              <p className="staff-portal-footer-name">Barnabas Dental</p>
              <p className="staff-portal-footer-tag">{copy.tag}</p>
            </div>
          </Link>

          <div className="staff-portal-footer-social" aria-label="Social media">
            {SOCIAL.map(({ href, label, Icon }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${label} (opens in a new tab)`}
                title={label}
              >
                <Icon aria-hidden />
              </a>
            ))}
          </div>
        </div>

        <nav className="staff-portal-footer-links" aria-label={`${portalLabel} shortcuts`}>
          {links.map((item) => (
            <Link key={item.path} to={`${basePath}${item.path}`}>
              {item.label}
            </Link>
          ))}
        </nav>

        <nav className="staff-portal-footer-account" aria-label="Account">
          <Link to={`${basePath}/profile`}>Profile</Link>
          <Link to={`${basePath}/notifications`}>Notifications</Link>
          <Link to={`${basePath}/profile/change-password`}>Change password</Link>
          {/* <Link to="/" >Clinic website</Link> */}
        </nav>

        <p className="staff-portal-footer-copy">
          &copy; {year} Barnabas Dental Clinic · {portalLabel} portal
        </p>
      </div>
    </footer>
  );
}
