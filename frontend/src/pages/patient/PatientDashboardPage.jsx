import { Link } from 'react-router-dom';
import { FiBell, FiCalendar, FiClock, FiCreditCard, FiUsers } from 'react-icons/fi';
import QueryState from '../../components/common/QueryState';
import ProfileCompletionBanner from '../../components/patient/ProfileCompletionBanner';
import PatientHero from '../../components/patient/PatientHero';
import AppointmentCard from '../../components/patient/AppointmentCard';
import { DashboardSkeleton } from '../../components/patient/PatientSkeletons';
import { useAuth } from '../../hooks/useAuth';
import { useBilling } from '../../hooks/useBilling';
import { useAppointments, useClinicInfo } from '../../hooks/useAppointments';
import { formatPrice } from '../../utils/formatters';

/** Soft prompts toward other portal areas (PDF: visits, billing, waitlist, alerts, dentists). */
const EXPLORE_LINKS = [
  {
    path: '/patient/appointments',
    label: 'My appointments',
    hint: 'See status, reschedule, or cancel when you need to.',
    icon: FiCalendar,
  },
  {
    path: '/patient/billing',
    label: 'Billing',
    hint: 'Check balances and payment details anytime.',
    icon: FiCreditCard,
  },
  {
    path: '/patient/waiting-list',
    label: 'Waiting list',
    hint: 'Preferred date full? Join the list and we will help you in.',
    icon: FiClock,
  },
  {
    path: '/patient/dentists',
    label: 'Our dentists',
    hint: 'Get to know who may care for you on your visit.',
    icon: FiUsers,
  },
  {
    path: '/patient/notifications',
    label: 'Alerts',
    hint: 'Confirmations, reminders, and clinic updates live here.',
    icon: FiBell,
  },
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
              <p className="patient-dashboard__kicker">Your visit</p>
              <h2 id="next-appt-heading" className="text-section-title">
                Your next visit
              </h2>
            </div>
            <Link to="/patient/appointments" className="text-link shrink-0 text-sm">
              All appointments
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
                {upcomingCount > 1 ? `${upcomingCount} upcoming · ` : null}
                <Link to="/patient/appointments" className="text-link">
                  Manage this visit →
                </Link>
              </p>
            </div>
          ) : (
            <div className="dashboard-empty">
              <span className="dashboard-empty__icon" aria-hidden>
                <FiCalendar className="h-5 w-5 sm:h-6 sm:w-6" />
              </span>
              <p className="mt-3 text-sm font-medium text-clinic-heading sm:text-base">
                No upcoming visits yet
              </p>
              <p className="mt-1 max-w-sm text-sm text-clinic-subtle">
                When you are ready, book a slot that fits your day — we will guide you through
                each step.
              </p>
              <Link to="/patient/book" className="btn-primary mt-4 inline-flex min-h-11 px-5">
                Book appointment
              </Link>
            </div>
          )}
        </section>

        <section aria-labelledby="billing-heading" className="patient-dashboard__section">
          <div className="patient-dashboard__section-head">
            <div>
              <p className="patient-dashboard__kicker">Payments</p>
              <h2 id="billing-heading" className="text-section-title">
                Billing
              </h2>
            </div>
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
            <div className="min-w-0">
              <p className="glance-card__label">Balance</p>
              <p className={`glance-card__value ${hasBalance ? 'glance-card__value--due' : ''}`}>
                {formatPrice(totalBalance)}
              </p>
              <p className="glance-card__meta">
                {hasBalance
                  ? 'A balance is waiting — open billing when you are ready to review or pay.'
                  : 'You are all clear. Open billing anytime to review past payments.'}
              </p>
            </div>
          </Link>
        </section>

        <section aria-labelledby="explore-heading" className="patient-dashboard__section">
          <div className="patient-dashboard__section-head patient-dashboard__section-head--stack">
            <div>
              <p className="patient-dashboard__kicker">Here for you</p>
              <h2 id="explore-heading" className="text-section-title">
                Explore at your pace
              </h2>
              <p className="patient-dashboard__lead">
                Everything you need for appointments, payments, and clinic updates — take a look
                whenever it feels right.
              </p>
            </div>
          </div>

          <ul className="patient-explore">
            {EXPLORE_LINKS.map(({ path, label, hint, icon: Icon }) => (
              <li key={path}>
                <Link to={path} className="patient-explore__card">
                  <span className="patient-explore__icon" aria-hidden>
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="patient-explore__copy">
                    <span className="patient-explore__label">{label}</span>
                    <span className="patient-explore__hint">{hint}</span>
                  </span>
                  <span className="patient-explore__arrow" aria-hidden>
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </QueryState>
    </div>
  );
}
