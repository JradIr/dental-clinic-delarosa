import { Link, useNavigate } from 'react-router-dom';
import { FiCalendar } from 'react-icons/fi';
import QueryState from '../../components/common/QueryState';
import DashAttentionInbox from '../../components/patient/DashAttentionInbox';
import PatientHero from '../../components/patient/PatientHero';
import AppointmentCard from '../../components/patient/AppointmentCard';
import VisitPrepChecklist from '../../components/patient/VisitPrepChecklist';
import DashRotatingNote from '../../components/patient/DashRotatingNote';
import { DashboardSkeleton } from '../../components/patient/PatientSkeletons';
import { useAuth } from '../../hooks/useAuth';
import { useBilling } from '../../hooks/useBilling';
import { useAppointments, useClinicInfo } from '../../hooks/useAppointments';
import { useNotifications } from '../../hooks/useNotifications';
import { getPatientPrimaryAction, shouldShowWelcomeTip } from '../../utils/patientBooking';
import { formatPrice, formatVisitCountdown } from '../../utils/formatters';

export default function PatientDashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const appointments = useAppointments('active');
  const billing = useBilling();
  const clinic = useClinicInfo();
  const { data: notifications = [] } = useNotifications();

  const isLoading = appointments.isLoading || billing.isLoading;
  const isError = appointments.isError || billing.isError;
  const error = appointments.error || billing.error;

  const holdStatuses = new Set(['pending', 'pencil_booked', 'pencil']);
  const activeList = (appointments.data || [])
    .filter((appt) => appt.series_role !== 'braces_monthly')
    .slice()
    .sort((a, b) => Number(holdStatuses.has(b.status)) - Number(holdStatuses.has(a.status)));
  const activeAppt = activeList[0] || null;
  const billingByAppointment = (billing.data || []).reduce((acc, record) => {
    if (record.appointment) acc[record.appointment] = record;
    return acc;
  }, {});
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

        {/* 4 — Care note */}
        <DashRotatingNote />

        {/* 5 + 6 — Next visit + Balance */}
        <div className="patient-dashboard__primary">
          <section
            aria-labelledby="next-appt-heading"
            className="patient-dashboard__section patient-dashboard__focus"
          >
            <div className="patient-dashboard__section-head">
              <div className="min-w-0">
                <p className="patient-dashboard__kicker">Appointments</p>
                <h2 id="next-appt-heading" className="text-section-title">
                  {activeAppt ? 'Next visit' : 'No upcoming visits'}
                </h2>
                {countdown && <p className="dash-countdown">{countdown}</p>}
              </div>
              <Link to="/patient/appointments" className="btn-ghost btn-sm shrink-0">
                View all
              </Link>
            </div>

            {activeAppt ? (
              <>
                <AppointmentCard
                  appointment={activeAppt}
                  billingRecord={billingByAppointment[activeAppt.id]}
                  compactTime
                  onCancel={() => navigate('/patient/appointments')}
                  onReschedule={() => navigate('/patient/appointments')}
                  onPay={() => navigate('/patient/appointments')}
                  onPayCash={() => navigate('/patient/appointments')}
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
            className="patient-dashboard__section"
          >
            <div className="patient-dashboard__section-head">
              <div className="min-w-0">
                <p className="patient-dashboard__kicker">Payments</p>
                <h2 id="billing-heading" className="text-section-title">
                  Balance
                </h2>
              </div>
              <Link to="/patient/billing" className="btn-ghost btn-sm shrink-0">
                Details
              </Link>
            </div>

            <Link
              to="/patient/billing"
              className={`dash-balance ${hasBalance ? 'dash-balance--due' : ''}`}
            >
              <p className="dash-balance__label">Amount due</p>
              <p className="dash-balance__value">{formatPrice(totalBalance)}</p>
              <p className="dash-balance__meta">{hasBalance ? 'Review billing' : 'All clear'}</p>
            </Link>
          </section>
        </div>
      </QueryState>
    </div>
  );
}
