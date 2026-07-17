import { Link } from 'react-router-dom';
import { FiCalendar, FiCreditCard } from 'react-icons/fi';
import QueryState from '../../components/common/QueryState';
import ProfileCompletionBanner from '../../components/patient/ProfileCompletionBanner';
import PatientHero from '../../components/patient/PatientHero';
import AppointmentCard from '../../components/patient/AppointmentCard';
import StatsCard from '../../components/patient/StatsCard';
import QuickActionGrid from '../../components/patient/QuickActionGrid';
import { DashboardSkeleton } from '../../components/patient/PatientSkeletons';
import { useAuth } from '../../hooks/useAuth';
import { useBilling } from '../../hooks/useBilling';
import { useAppointments, useClinicInfo } from '../../hooks/useAppointments';
import { formatDate, formatPrice, formatTime } from '../../utils/formatters';

const QUICK_ACTIONS = [
  { path: '/patient/book', label: 'Book', icon: 'book' },
  { path: '/patient/appointments', label: 'Visits', icon: 'clipboard' },
  { path: '/patient/calendar', label: 'Calendar', icon: 'calendar' },
  { path: '/patient/dentists', label: 'Dentists', icon: 'dentists' },
  { path: '/patient/billing', label: 'Billing', icon: 'billing' },
  { path: '/patient/waiting-list', label: 'Waitlist', icon: 'clock' },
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

  const nextVisitSubtext = activeAppt
    ? `${formatDate(activeAppt.appointment_date)} · ${formatTime(activeAppt.start_time)}`
    : 'No visit scheduled';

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

        <section aria-labelledby="overview-heading" className="patient-dashboard__section">
          <h2 id="overview-heading" className="sr-only">
            Overview
          </h2>
          <div className="patient-dashboard__stats">
            <StatsCard
              label="Upcoming visits"
              value={upcomingCount}
              subtext={upcomingCount === 1 ? 'Active appointment' : 'Active appointments'}
              accent="sky"
            />
            <StatsCard
              label="Next visit"
              value={activeAppt ? formatTime(activeAppt.start_time) : '—'}
              subtext={nextVisitSubtext}
              accent="sky"
            />
            <StatsCard
              label="Balance"
              value={formatPrice(totalBalance)}
              subtext={hasBalance ? 'Amount due' : 'All clear'}
              accent={hasBalance ? 'amber' : 'emerald'}
              highlight={hasBalance}
              className="col-span-2 sm:col-span-1"
            />
          </div>
        </section>

        <section aria-labelledby="quick-actions-heading" className="patient-dashboard__section">
          <div className="patient-dashboard__section-head">
            <h2 id="quick-actions-heading" className="text-section-title">
              Quick actions
            </h2>
          </div>
          <QuickActionGrid actions={QUICK_ACTIONS} />
        </section>

        <div className="patient-dashboard__content">
          <section
            aria-labelledby="next-appt-heading"
            className="patient-dashboard__visit"
          >
            <div className="patient-dashboard__section-head">
              <h2 id="next-appt-heading" className="text-section-title">
                Next visit
              </h2>
              {activeAppt && (
                <Link to="/patient/appointments" className="text-link shrink-0 text-sm">
                  All visits
                </Link>
              )}
            </div>

            {activeAppt ? (
              <AppointmentCard
                appointment={activeAppt}
                showActions={false}
                onCancel={() => {}}
                onReschedule={() => {}}
              />
            ) : (
              <div className="dashboard-empty">
                <span className="dashboard-empty__icon" aria-hidden>
                  <FiCalendar className="h-5 w-5 sm:h-6 sm:w-6" />
                </span>
                <p className="mt-3 text-sm font-medium text-clinic-heading sm:text-base">
                  No upcoming visits
                </p>
                <p className="mt-1 max-w-sm text-sm text-clinic-subtle">
                  Schedule an appointment when you are ready.
                </p>
                <Link to="/patient/book" className="btn-primary mt-4 inline-flex min-h-11 px-5">
                  Book appointment
                </Link>
              </div>
            )}
          </section>

          <aside className="patient-dashboard__aside" aria-label="Account summary">
            <Link
              to="/patient/billing"
              className={`dashboard-side-card ${
                hasBalance ? 'dashboard-side-card--due' : 'dashboard-side-card--clear'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wide text-clinic-subtle">
                    Billing
                  </p>
                  <p
                    className={`mt-1.5 text-xl font-bold tracking-tight sm:text-2xl ${
                      hasBalance ? 'dashboard-side-card__amount--due' : 'text-clinic-700'
                    }`}
                  >
                    {formatPrice(totalBalance)}
                  </p>
                  <p className="mt-1 text-sm text-clinic-body">
                    {hasBalance ? 'Outstanding balance' : 'No balance due'}
                  </p>
                </div>
                <span
                  className={`dashboard-side-card__icon ${
                    hasBalance
                      ? 'dashboard-side-card__icon--due'
                      : 'bg-clinic-50 text-clinic-600'
                  }`}
                  aria-hidden
                >
                  <FiCreditCard className="h-5 w-5" />
                </span>
              </div>
              <span className="mt-4 inline-flex text-sm font-medium text-clinic-link">
                View billing details →
              </span>
            </Link>
          </aside>
        </div>
      </QueryState>
    </div>
  );
}
