import { Link } from 'react-router-dom';
import QueryState from '../../components/common/QueryState';
import ProfileCompletionBanner from '../../components/patient/ProfileCompletionBanner';
import PatientHero from '../../components/patient/PatientHero';
import AppointmentCard from '../../components/patient/AppointmentCard';
import { DashboardSkeleton } from '../../components/patient/PatientSkeletons';
import { useAuth } from '../../hooks/useAuth';
import { useBilling } from '../../hooks/useBilling';
import { useAppointments, useClinicInfo } from '../../hooks/useAppointments';
import { formatPrice } from '../../utils/formatters';

export default function PatientDashboardPage() {
  const { user } = useAuth();
  const clinic = useClinicInfo();
  const appointments = useAppointments('active');
  const billing = useBilling();

  const isLoading = clinic.isLoading || appointments.isLoading || billing.isLoading;
  const isError = clinic.isError || appointments.isError || billing.isError;
  const error = clinic.error || appointments.error || billing.error;

  const activeAppt = appointments.data?.[0] || null;
  const totalBalance = (billing.data || []).reduce((sum, b) => sum + Number(b.balance), 0);

  const refetchAll = () => {
    clinic.refetch();
    appointments.refetch();
    billing.refetch();
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PatientHero user={user} clinicInfo={null} />
        <DashboardSkeleton />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <QueryState isError={isError} error={error} onRetry={refetchAll}>
        <PatientHero user={user} clinicInfo={clinic.data} />
        <ProfileCompletionBanner user={user} />

        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-clinic-heading">Next appointment</h2>
            {activeAppt && (
              <Link
                to="/patient/appointments"
                className="text-sm text-clinic-500 hover:text-clinic-700"
              >
                View all →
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
            <div className="rounded-xl border border-dashed border-clinic-200 bg-clinic-50/50 px-4 py-8 text-center">
              <p className="text-clinic-body">No upcoming appointments</p>
              <Link to="/patient/book" className="btn-primary mt-4 inline-flex">
                Book a visit
              </Link>
            </div>
          )}
        </section>

        <Link
          to="/patient/billing"
          className={`flex items-center justify-between rounded-xl border px-4 py-3 transition-colors hover:bg-clinic-50/60 ${
            totalBalance > 0
              ? 'border-amber-200 bg-amber-50/50'
              : 'border-clinic-100 bg-white'
          }`}
        >
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-clinic-subtle">
              Balance due
            </p>
            <p
              className={`mt-0.5 text-xl font-bold ${
                totalBalance > 0 ? 'text-amber-800' : 'text-clinic-700'
              }`}
            >
              {formatPrice(totalBalance)}
            </p>
          </div>
          <span className="text-sm text-clinic-500">Billing →</span>
        </Link>
      </QueryState>
    </div>
  );
}
