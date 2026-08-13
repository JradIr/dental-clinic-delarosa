import { Link } from 'react-router-dom';
import { FiCalendar, FiCreditCard } from 'react-icons/fi';
import QueryState from '../../components/common/QueryState';
import ProfileCompletionBanner from '../../components/patient/ProfileCompletionBanner';
import PatientWelcomeTip from '../../components/patient/PatientWelcomeTip';
import PatientHero from '../../components/patient/PatientHero';
import AppointmentCard from '../../components/patient/AppointmentCard';
import { DashboardSkeleton } from '../../components/patient/PatientSkeletons';
import { useAuth } from '../../hooks/useAuth';
import { useBilling } from '../../hooks/useBilling';
import { useAppointments, useClinicInfo } from '../../hooks/useAppointments';
import { getPatientPrimaryAction, shouldShowWelcomeTip } from '../../utils/patientBooking';
import { formatPrice } from '../../utils/formatters';

export default function PatientDashboardPage() {
  const { user } = useAuth();
  const appointments = useAppointments('active');
  const billing = useBilling();
  const clinic = useClinicInfo();

  const isLoading = appointments.isLoading || billing.isLoading;
  const isError = appointments.isError || billing.isError;
  const error = appointments.error || billing.error;

  const activeList = appointments.data || [];
  const activeAppt = activeList[0] || null;
  const pencilHours = clinic.data?.pencil_booking_hours || 4;
  const totalBalance = (billing.data || []).reduce((sum, b) => sum + Number(b.balance), 0);
  const hasBalance = totalBalance > 0;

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
        <PatientHero
          user={user}
          actionTo={primaryAction.to}
          actionLabel={primaryAction.label}
          actionKind={actionKind}
        />

        <div className="space-y-3">
          <ProfileCompletionBanner user={user} />
          <PatientWelcomeTip enabled={shouldShowWelcomeTip(user, activeList)} />
        </div>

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
              </div>
              {activeAppt && (
                <Link to="/patient/appointments" className="patient-dashboard__head-link">
                  View all
                </Link>
              )}
            </div>

            {activeAppt ? (
              <AppointmentCard
                appointment={activeAppt}
                showActions={false}
                showNextStep={false}
                compactTime
                onCancel={() => {}}
                onReschedule={() => {}}
              />
            ) : (
              <div className="dashboard-empty">
                <span className="dashboard-empty__icon" aria-hidden>
                  <FiCalendar className="h-5 w-5 sm:h-6 sm:w-6" />
                </span>
                <p className="dashboard-empty__title">Nothing scheduled yet</p>
                <p className="dashboard-empty__text">
                  Use <strong>Book</strong> in the menu when you are ready.
                </p>
              </div>
            )}
          </section>

          <section aria-labelledby="billing-heading" className="patient-dashboard__section">
            <div className="patient-dashboard__section-head">
              <div className="min-w-0">
                <p className="patient-dashboard__kicker">Payments</p>
                <h2 id="billing-heading" className="text-section-title">
                  Balance
                </h2>
              </div>
              <Link to="/patient/billing" className="patient-dashboard__head-link">
                View billing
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
              </div>
            </Link>
          </section>
        </div>
      </QueryState>
    </div>
  );
}
