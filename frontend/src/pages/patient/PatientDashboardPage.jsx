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

/** Soft prompts toward other portal areas — each card has its own image. */
const EXPLORE_LINKS = [
  {
    path: '/patient/appointments',
    label: 'My appointments',
    hint: 'View status, reschedule, or cancel.',
    icon: FiCalendar,
    image: '/images/dash-appointments.jpg',
    alt: 'Appointment scheduling desk',
  },
  {
    path: '/patient/billing',
    label: 'Billing',
    hint: 'Balances and payment history.',
    icon: FiCreditCard,
    image: '/images/dash-billing.jpg',
    alt: 'Clinic billing and payment desk',
  },
  {
    path: '/patient/waiting-list',
    label: 'Waiting list',
    hint: 'Join when your preferred date is full.',
    icon: FiClock,
    image: '/images/home-visit.jpg',
    alt: 'Clinic reception waiting area',
  },
  {
    path: '/patient/dentists',
    label: 'Our dentists',
    hint: 'Meet the team who may care for you.',
    icon: FiUsers,
    image: '/images/dash-dentists.jpg',
    alt: 'Dentist at Barnabas Dental Clinic',
  },
  {
    path: '/patient/notifications',
    label: 'Alerts',
    hint: 'Reminders and clinic updates.',
    icon: FiBell,
    image: '/images/home-services.jpg',
    alt: 'Dental care preparation',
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

        <div className="patient-dashboard__primary">
          <section
            aria-labelledby="next-appt-heading"
            className="patient-dashboard__section patient-dashboard__focus"
          >
            <div className="patient-dashboard__section-head">
              <div className="min-w-0">
                <p className="patient-dashboard__kicker">Appointments</p>
                <h2 id="next-appt-heading" className="text-section-title">
                  Your next visit
                </h2>
              </div>
              <Link to="/patient/appointments" className="patient-dashboard__head-link">
                View all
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
                  {upcomingCount > 1 ? <span>{upcomingCount} upcoming · </span> : null}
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
                <p className="dashboard-empty__title">No visits scheduled</p>
                <p className="dashboard-empty__text">
                  Book a time that works for you — we will walk you through each step.
                </p>
                <Link
                  to="/patient/book"
                  className="btn-primary mt-4 inline-flex min-h-11 w-full max-w-xs justify-center px-5 sm:w-auto"
                >
                  Book appointment
                </Link>
              </div>
            )}
          </section>

          <section aria-labelledby="billing-heading" className="patient-dashboard__section">
            <div className="patient-dashboard__section-head">
              <div className="min-w-0">
                <p className="patient-dashboard__kicker">Payments</p>
                <h2 id="billing-heading" className="text-section-title">
                  Billing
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
                <p className="glance-card__label">Current balance</p>
                <p className={`glance-card__value ${hasBalance ? 'glance-card__value--due' : ''}`}>
                  {formatPrice(totalBalance)}
                </p>
                <p className="glance-card__meta">
                  {hasBalance
                    ? 'Open billing to review or pay when you are ready.'
                    : 'All clear. Tap to review past payments.'}
                </p>
              </div>
            </Link>
          </section>
        </div>

        <section aria-labelledby="explore-heading" className="patient-dashboard__section">
          <div className="patient-dashboard__section-head patient-dashboard__section-head--stack">
            <div className="min-w-0">
              <p className="patient-dashboard__kicker">More help</p>
              <h2 id="explore-heading" className="text-section-title">
                Explore when you need it
              </h2>
              <p className="patient-dashboard__lead">
                Appointments, payments, and updates — open any section below.
              </p>
            </div>
          </div>

          <ul className="patient-explore">
            {EXPLORE_LINKS.map(({ path, label, hint, icon: Icon, image, alt }) => (
              <li key={path} className="min-w-0">
                <Link to={path} className="patient-explore__card patient-explore__card--media">
                  <span className="patient-explore__thumb">
                    <img src={image} alt={alt} width={160} height={120} loading="lazy" />
                    <span className="patient-explore__icon" aria-hidden>
                      <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    </span>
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
