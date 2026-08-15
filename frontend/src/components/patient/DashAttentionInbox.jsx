import { Link } from 'react-router-dom';
import { FiBell, FiCreditCard } from 'react-icons/fi';
import ProfileCompletionBanner from './ProfileCompletionBanner';
import PatientWelcomeTip from './PatientWelcomeTip';
import { formatPrice } from '../../utils/formatters';

export default function DashAttentionInbox({
  user,
  showWelcomeTip = false,
  hasBalance = false,
  totalBalance = 0,
  unreadCount = 0,
}) {
  const showBalance = hasBalance;
  const showAlerts = unreadCount > 0;

  return (
    <div className="dash-alerts" aria-label="Needs attention">
      <ProfileCompletionBanner user={user} />
      <PatientWelcomeTip enabled={showWelcomeTip} />

      {showBalance && (
        <Link to="/patient/billing" className="dash-inbox-row dash-inbox-row--warn">
          <span className="dash-inbox-row__icon" aria-hidden>
            <FiCreditCard />
          </span>
          <span className="dash-inbox-row__body">
            <span className="dash-inbox-row__title">Balance due</span>
            <span className="dash-inbox-row__meta">
              {formatPrice(totalBalance)} — review billing
            </span>
          </span>
          <span className="dash-inbox-row__action">Open</span>
        </Link>
      )}

      {showAlerts && (
        <Link to="/patient/notifications" className="dash-inbox-row">
          <span className="dash-inbox-row__icon" aria-hidden>
            <FiBell />
          </span>
          <span className="dash-inbox-row__body">
            <span className="dash-inbox-row__title">
              {unreadCount} unread alert{unreadCount === 1 ? '' : 's'}
            </span>
            <span className="dash-inbox-row__meta">Tap to read messages from the clinic</span>
          </span>
          <span className="dash-inbox-row__action">Open</span>
        </Link>
      )}
    </div>
  );
}
