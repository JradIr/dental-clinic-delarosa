import { Link } from 'react-router-dom';
import { FiCalendar, FiCreditCard } from 'react-icons/fi';
import QueryState from '../../components/common/QueryState';
import ProfileCompletionBanner from '../../components/patient/ProfileCompletionBanner';
import PatientHero from '../../components/patient/PatientHero';
import QuickActionGrid from '../../components/patient/QuickActionGrid';
import StatsCard from '../../components/patient/StatsCard';
import AppointmentCard from '../../components/patient/AppointmentCard';
import ClinicPolicyBanner from '../../components/patient/ClinicPolicyBanner';
import { DashboardSkeleton } from '../../components/patient/PatientSkeletons';
import { useAuth } from '../../hooks/useAuth';
import { useBilling } from '../../hooks/useBilling';
import { useNotifications } from '../../hooks/useNotifications';
import { useAppointments, useClinicInfo } from '../../hooks/useAppointments';
import { formatPrice } from '../../utils/formatters';

const QUICK_ACTIONS = [
  { path: '/patient/book', label: 'Book Visit', icon: 'book' },
  { path: '/patient/calendar', label: 'Calendar', icon: 'calendar' },
  { path: '/patient/waiting-list', label: 'Waiting List', icon: 'clock' },
  { path: '/patient/profile', label: 'Profile', icon: 'user' },
];

export default function PatientDashboardPage() {
  const { user } = useAuth();
  const clinic = useClinicInfo();
  const appointments = useAppointments('active');
  const billing = useBilling();
  const notifications = useNotifications();

  const isLoading =
    clinic.isLoading || appointments.isLoading || billing.isLoading || notifications.isLoading;
  const isError =
    clinic.isError || appointments.isError || billing.isError || notifications.isError;
  const error = clinic.error || appointments.error || billing.error || notifications.error;

  const activeList = appointments.data || [];
  const activeAppt = activeList[0] || null;
  const activeCount = activeList.length;
  const totalBalance = (billing.data || []).reduce((sum, b) => sum + Number(b.balance), 0);
  const unreadCount = (notifications.data || []).filter((n) => !n.is_read).length;
  const hasBalance = totalBalance > 0;

  const refetchAll = () => {
    clinic.refetch();
    appointments.refetch();
    billing.refetch();
    notifications.refetch();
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
        <PatientHero user={user} clinicInfo={clinic.data} showBookCta={!activeAppt} />
        <ProfileCompletionBanner user={user} />

        <section aria-label="Overview">
          <div className="patient-dashboard__stats">
            <StatsCard
              label="Upcoming"
              value={activeCount > 0 ? String(activeCount) : 'None'}
              subtext={activeCount > 0 ? 'Scheduled visit(s)' : 'No visits booked'}
              accent={activeCount > 0 ? 'emerald' : 'sky'}
            />
            <StatsCard
              label="Balance due"
              value={formatPrice(totalBalance)}
              subtext={hasBalance ? 'Payment outstanding' : 'All settled'}
              accent={hasBalance ? 'amber' : 'emerald'}
              highlight={hasBalance}
            />
            <StatsCard
              label="Alerts"
              value={String(unreadCount)}
              subtext={unreadCount ? 'Unread notifications' : 'Inbox clear'}
              accent="sky"
              className="col-span-2 sm:col-span-1"
            />
          </div>
        </section>

        <div className="patient-dashboard__main">
          <section className="min-w-0 md:col-span-3" aria-labelledby="next-appt-heading">
            <div className="mb-2.5 flex items-center justify-between gap-2 sm:mb-3 sm:gap-3">
              <h2 id="next-appt-heading" className="text-section-title truncate">
                Next appointment
              </h2>
              <Link to="/patient/appointments" className="text-link shrink-0 text-xs sm:text-sm">
                View all
              </Link>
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
                  No upcoming appointments
                </p>
                <p className="mt-1 max-w-xs text-xs text-clinic-subtle sm:text-sm">
                  Reserve a visit when you are ready.
                </p>
                <Link to="/patient/book" className="btn-primary mt-4 inline-flex min-h-11 px-5">
                  Book a visit
                </Link>
              </div>
            )}
          </section>

          <aside className="flex min-w-0 flex-col gap-4 md:col-span-2 md:gap-5">
            <Link
              to="/patient/billing"
              className={`dashboard-side-card ${
                hasBalance ? 'dashboard-side-card--due' : 'dashboard-side-card--clear'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-clinic-subtle sm:text-xs">
                    Billing
                  </p>
                  <p
                    className={`mt-1 break-words text-xl font-bold tracking-tight sm:text-2xl ${
                      hasBalance ? 'text-amber-800' : 'text-clinic-700'
                    }`}
                  >
                    {formatPrice(totalBalance)}
                  </p>
                  <p className="mt-1 text-xs text-clinic-body sm:text-sm">
                    {hasBalance ? 'Balance due at the clinic' : 'No outstanding balance'}
                  </p>
                </div>
                <span
                  className={`dashboard-side-card__icon ${
                    hasBalance ? 'bg-amber-100 text-amber-700' : 'bg-clinic-50 text-clinic-600'
                  }`}
                >
                  <FiCreditCard className="h-4 w-4 sm:h-5 sm:w-5" />
                </span>
              </div>
              <span className="mt-3 inline-flex text-xs font-medium text-clinic-link sm:text-sm">
                Open billing →
              </span>
            </Link>

            <section aria-labelledby="quick-actions-heading">
              <h2 id="quick-actions-heading" className="mb-2.5 text-section-title sm:mb-3">
                Quick actions
              </h2>
              <QuickActionGrid actions={QUICK_ACTIONS} />
            </section>
          </aside>
        </div>

        <ClinicPolicyBanner clinicInfo={clinic.data} />
      </QueryState>
    </div>
  );
}
