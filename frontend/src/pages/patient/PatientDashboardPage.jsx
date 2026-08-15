import { Link } from 'react-router-dom';
import {
  FiBell,
  FiCalendar,
  FiClipboard,
  FiCreditCard,
  FiPlusCircle,
  FiUser,
} from 'react-icons/fi';
import QueryState from '../../components/common/QueryState';
import DashAttentionInbox from '../../components/patient/DashAttentionInbox';
import PatientHero from '../../components/patient/PatientHero';
import AppointmentCard from '../../components/patient/AppointmentCard';
import VisitPrepChecklist from '../../components/patient/VisitPrepChecklist';
import { DashboardSkeleton } from '../../components/patient/PatientSkeletons';
import { useAuth } from '../../hooks/useAuth';
import { useBilling } from '../../hooks/useBilling';
import { useAppointments, useClinicInfo } from '../../hooks/useAppointments';
import { useNotifications } from '../../hooks/useNotifications';
import { getPatientPrimaryAction, shouldShowWelcomeTip } from '../../utils/patientBooking';
import { formatPrice, formatVisitCountdown } from '../../utils/formatters';

const QUICK_LINKS = [
  { to: '/patient/book', label: 'Book', icon: FiPlusCircle },
  { to: '/patient/appointments', label: 'Visits', icon: FiClipboard },
  { to: '/patient/billing', label: 'Billing', icon: FiCreditCard },
  { to: '/patient/notifications', label: 'Alerts', icon: FiBell },
  { to: '/patient/profile', label: 'Profile', icon: FiUser },
];

export default function PatientDashboardPage() {
  const { user } = useAuth();
  const appointments = useAppointments('active');
  const billing = useBilling();
  const clinic = useClinicInfo();
  const { data: notifications = [] } = useNotifications();

  const isLoading = appointments.isLoading || billing.isLoading;
  const isError = appointments.isError || billing.isError;
  const error = appointments.error || billing.error;

  const activeList = appointments.data || [];
  const activeAppt = activeList[0] || null;
  const pencilHours = clinic.data?.pencil_booking_hours || 4;
  const totalBalance = (billing.data || []).reduce((sum, b) => sum + Number(b.balance), 0);
  const hasBalance = totalBalance > 0;
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const primaryAction = getPatientPrimaryAction({
    user,
    activeAppointments: activeList,
    pencilHours,
  });
  const actionKind =
    primaryAction.to === '/patient/profile'
      ? 'profile'
      : primaryAction.to === '/patient/appointments'
        ? 'appointments'
        : 'book';

  const countdown = activeAppt
    ? formatVisitCountdown(activeAppt.appointment_date, activeAppt.start_time)
    : '';

  const refetchAll = () => {
    appointments.refetch();
    billing.refetch();
  };

  if (isLoading) {
    return (
      <div className="patient-dashboard">
        <PatientHero user={user} />
        <DashboardSkeleton />
      </div>
    );
  }

  return (
    <div className="patient-dashboard">
      <QueryState isError={isError} error={error} onRetry={refetchAll}>
        {/* 1 — Welcome */}
        <PatientHero
          user={user}
          actionTo={primaryAction.to}
          actionLabel={primaryAction.label}
          actionKind={actionKind}
          visitCount={activeList.length}
        />

        {/* 2 — Needs attention */}
        <DashAttentionInbox
          user={user}
          showWelcomeTip={shouldShowWelcomeTip(user, activeList)}
          hasBalance={hasBalance}
          totalBalance={totalBalance}
          unreadCount={unreadCount}
        />

        {/* 3 — Overview */}
        <section className="dash-stats" aria-label="Overview">
          <Link to="/patient/appointments" className="dash-stat dash-stat--link">
            <span className="dash-stat__label">Upcoming visits</span>
            <span className="dash-stat__value">{activeList.length}</span>
          </Link>
          <Link
            to="/patient/billing"
            className={`dash-stat dash-stat--link ${hasBalance ? 'dash-stat--warn' : ''}`}
          >
            <span className="dash-stat__label">Balance due</span>
            <span className="dash-stat__value">{formatPrice(totalBalance)}</span>
          </Link>
          <Link to="/patient/notifications" className="dash-stat dash-stat--link">
            <span className="dash-stat__label">Unread alerts</span>
            <span className="dash-stat__value">{unreadCount}</span>
          </Link>
        </section>

        {/* 4 — Shortcuts */}
        <nav className="dash-quick" aria-label="Quick links">
          {QUICK_LINKS.map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} className="dash-quick__item">
              <span className="dash-quick__icon" aria-hidden>
                <Icon />
              </span>
              <span>{label}</span>
            </Link>
          ))}
        </nav>

        {/* 5 + 6 — Next visit + Balance */}
        <div className="patient-dashboard__primary">
          <section
            aria-labelledby="next-appt-heading"
            className="dash-panel patient-dashboard__section patient-dashboard__focus"
          >
            <div className="patient-dashboard__section-head">
              <div className="min-w-0">
                <p className="patient-dashboard__kicker">Appointments</p>
                <h2 id="next-appt-heading" className="text-section-title">
                  {activeAppt ? 'Next visit' : 'No upcoming visits'}
                </h2>
                {countdown && <p className="dash-countdown">{countdown}</p>}
              </div>
              <Link to="/patient/appointments" className="patient-dashboard__head-link">
                View all
              </Link>
            </div>

            {activeAppt ? (
              <>
                <AppointmentCard
                  appointment={activeAppt}
                  showActions={false}
                  showNextStep={false}
                  compactTime
                  onCancel={() => {}}
                  onReschedule={() => {}}
                />
                <VisitPrepChecklist />
              </>
            ) : (
              <div className="dashboard-empty">
                <span className="dashboard-empty__icon" aria-hidden>
                  <FiCalendar className="h-5 w-5 sm:h-6 sm:w-6" />
                </span>
                <p className="dashboard-empty__title">Nothing scheduled yet</p>
                <p className="dashboard-empty__text">Book a visit when you are ready.</p>
                <Link to="/patient/book" className="btn-primary btn-sm mt-3 inline-flex">
                  Book appointment
                </Link>
              </div>
            )}
          </section>

          <section
            aria-labelledby="billing-heading"
            className="dash-panel patient-dashboard__section"
          >
            <div className="patient-dashboard__section-head">
              <div className="min-w-0">
                <p className="patient-dashboard__kicker">Payments</p>
                <h2 id="billing-heading" className="text-section-title">
                  Balance
                </h2>
              </div>
              <Link to="/patient/billing" className="patient-dashboard__head-link">
                Details
              </Link>
            </div>

            <Link
              to="/patient/billing"
              className={`glance-card glance-card--single ${hasBalance ? 'glance-card--due' : 'glance-card--clear'}`}
            >
              <span
                className={`glance-card__icon ${hasBalance ? 'glance-card__icon--due' : ''}`}
                aria-hidden
              >
                <FiCreditCard className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="glance-card__label">Amount due</p>
                <p className={`glance-card__value ${hasBalance ? 'glance-card__value--due' : ''}`}>
                  {formatPrice(totalBalance)}
                </p>
                <p className="glance-card__meta">{hasBalance ? 'Review billing' : 'All clear'}</p>
              </div>
            </Link>
          </section>
        </div>
      </QueryState>
    </div>
  );
}
