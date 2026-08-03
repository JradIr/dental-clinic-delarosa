import { Link } from 'react-router-dom';
import { FiCalendar, FiCreditCard } from 'react-icons/fi';
import QueryState from '../../components/common/QueryState';
import ProfileCompletionBanner from '../../components/patient/ProfileCompletionBanner';
import PatientHero from '../../components/patient/PatientHero';
import AppointmentCard from '../../components/patient/AppointmentCard';
import QuickActionGrid from '../../components/patient/QuickActionGrid';
import { DashboardSkeleton } from '../../components/patient/PatientSkeletons';
import { useAuth } from '../../hooks/useAuth';
import { useBilling } from '../../hooks/useBilling';
import { useAppointments, useClinicInfo } from '../../hooks/useAppointments';
import { formatDate, formatPrice, formatTime } from '../../utils/formatters';

/** Shortcuts for items not already in the primary bottom nav */
const MORE_ACTIONS = [
  { path: '/patient/dentists', label: 'Dentists', icon: 'dentists' },
  { path: '/patient/calendar', label: 'Calendar', icon: 'calendar' },
  { path: '/patient/waiting-list', label: 'Waitlist', icon: 'clock' },
  { path: '/patient/profile', label: 'Profile', icon: 'user' },
];

export default function PatientDashboardPage() {
  const { user } = useAuth();
  const clinic = useClinicInfo();
  const appointments = useAppointments('active');
  const billing = useBilling();

  const isLoading = clinic.isLoading || appointments.isLoading || billing.isLoading;
  const isError = clinic.isError || appointments.isError || billing.isError;
  const error = clinic.error || appointments.error || billing.error;

  const activeList = appointments.data || [];
  const activeAppt = activeList[0] || null;
  const upcomingCount = activeList.length;
  const totalBalance = (billing.data || []).reduce((sum, b) => sum + Number(b.balance), 0);
  const hasBalance = totalBalance > 0;

  const refetchAll = () => {
    clinic.refetch();
    appointments.refetch();
    billing.refetch();
  };

  if (isLoading) {
    return (
      <div className="patient-dashboard">
        <PatientHero user={user} clinicInfo={null} />
        <DashboardSkeleton />
      </div>
    );
  }

  return (
    <div className="patient-dashboard">
      <QueryState isError={isError} error={error} onRetry={refetchAll}>
        <PatientHero user={user} clinicInfo={clinic.data} />
        <ProfileCompletionBanner user={user} />

        <section
          aria-labelledby="next-appt-heading"
          className="patient-dashboard__section patient-dashboard__focus"
        >
          <div className="patient-dashboard__section-head">
            <div>
              <p className="patient-dashboard__kicker">Focus</p>
              <h2 id="next-appt-heading" className="text-section-title">
                Next visit
              </h2>
            </div>
            <Link to="/patient/appointments" className="text-link shrink-0 text-sm">
              All visits
            </Link>
          </div>

          {activeAppt ? (
            <div className="patient-dashboard__focus-card">
              <AppointmentCard
                appointment={activeAppt}
                showActions={false}
                onCancel={() => {}}
                onReschedule={() => {}}
              />
              <p className="patient-dashboard__focus-hint">
                {upcomingCount > 1
                  ? `${upcomingCount} upcoming visits · `
                  : null}
                <Link to="/patient/appointments" className="text-link">
                  Manage visit →
                </Link>
              </p>
            </div>
          ) : (
            <div className="dashboard-empty">
              <span className="dashboard-empty__icon" aria-hidden>
                <FiCalendar className="h-5 w-5 sm:h-6 sm:w-6" />
              </span>
              <p className="mt-3 text-sm font-medium text-clinic-heading sm:text-base">
                No upcoming visits
              </p>
              <p className="mt-1 max-w-sm text-sm text-clinic-subtle">
                Book a slot when you are ready — it only takes a minute.
              </p>
              <Link to="/patient/book" className="btn-primary mt-4 inline-flex min-h-11 px-5">
                Book appointment
              </Link>
            </div>
          )}
        </section>

        <section aria-labelledby="glance-heading" className="patient-dashboard__section">
          <div className="patient-dashboard__section-head">
            <div>
              <p className="patient-dashboard__kicker">Overview</p>
              <h2 id="glance-heading" className="text-section-title">
                At a glance
              </h2>
            </div>
          </div>

          <div className="patient-dashboard__glance">
            <Link to="/patient/appointments" className="glance-card">
              <span className="glance-card__icon" aria-hidden>
                <FiCalendar className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="glance-card__label">Upcoming visits</p>
                <p className="glance-card__value">{upcomingCount}</p>
                <p className="glance-card__meta">
                  {activeAppt
                    ? `${formatDate(activeAppt.appointment_date)} · ${formatTime(activeAppt.start_time)}`
                    : 'None scheduled'}
                </p>
              </div>
            </Link>

            <Link
              to="/patient/billing"
              className={`glance-card ${hasBalance ? 'glance-card--due' : 'glance-card--clear'}`}
            >
              <span
                className={`glance-card__icon ${hasBalance ? 'glance-card__icon--due' : ''}`}
                aria-hidden
              >
                <FiCreditCard className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="glance-card__label">Balance</p>
                <p className={`glance-card__value ${hasBalance ? 'glance-card__value--due' : ''}`}>
                  {formatPrice(totalBalance)}
                </p>
                <p className="glance-card__meta">
                  {hasBalance ? 'Amount due · View billing' : 'All clear · View billing'}
                </p>
              </div>
            </Link>
          </div>
        </section>

        <section aria-labelledby="more-actions-heading" className="patient-dashboard__section">
          <div className="patient-dashboard__section-head">
            <div>
              <p className="patient-dashboard__kicker">Navigate</p>
              <h2 id="more-actions-heading" className="text-section-title">
                More
              </h2>
            </div>
          </div>
          <QuickActionGrid actions={MORE_ACTIONS} columns={4} />
        </section>
      </QueryState>
    </div>
  );
}
