import { Link } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader';
import QueryState from '../../components/common/QueryState';
import DentistStatsGrid from '../../components/dentist/DentistStatsGrid';
import { useAuth } from '../../hooks/useAuth';
import { usePermission } from '../../hooks/usePermission';
import { useStaffPaths } from '../../hooks/useStaffPaths';
import { useDashboardStats } from '../../hooks/useReports';
import { useStaffSchedule } from '../../hooks/useStaffAppointments';
import { toApiDate } from '../../utils/clinicDates';
import { formatTime, formatDuration } from '../../utils/formatters';

const CLOSED_STATUSES = new Set(['completed', 'cancelled', 'no_show']);

export default function DentistDashboardPage() {
  const { user } = useAuth();
  const { can } = usePermission();
  const { path } = useStaffPaths();
  const today = toApiDate(new Date());

  const statsQuery = useDashboardStats(can('reports.view'));
  const schedule = useStaffSchedule(can('appointments.view') ? today : null);
  const todayAppts = schedule.data?.appointments || [];
  const completedToday = todayAppts.filter((appt) => appt.status === 'completed').length;
  const remainingToday = todayAppts.filter((appt) => !CLOSED_STATUSES.has(appt.status)).length;

  const stats = {
    isLoading: statsQuery.isLoading || schedule.isLoading,
    todayCount: statsQuery.data?.today_appointments ?? todayAppts.length,
    activePatients: statsQuery.data?.active_patients,
    pendingAppointments: statsQuery.data?.pending_appointments,
    pendingDownPayments: statsQuery.data?.pending_down_payments,
    newPatientsMonth: statsQuery.data?.new_patients_month,
    completedToday,
    remainingToday,
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dentist Dashboard"
        subtitle={`Welcome, Dr. ${user?.last_name || user?.first_name || user?.email}`}
        actions={
          <button type="button" className="btn-outline btn-sm" onClick={() => statsQuery.refetch()}>
            Refresh
          </button>
        }
      />

      {can('billing.view') && (
        <Link
          to={path('/braces-approvals')}
          className={`card flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between ${
            (stats.pendingDownPayments || 0) > 0 ? 'border-amber-300 bg-amber-50' : ''
          }`}
        >
          <div>
            <p className="text-lg font-semibold text-clinic-heading">
              {(stats.pendingDownPayments || 0) > 0
                ? `${stats.pendingDownPayments} braces down payment${stats.pendingDownPayments === 1 ? '' : 's'} waiting for approval`
                : 'Braces down payments'}
            </p>
            <p className="mt-1 text-sm text-clinic-body">
              Reception submits these. Open the list to approve a pending request.
            </p>
          </div>
          <span className="btn-primary shrink-0 text-center">Review pending approvals</span>
        </Link>
      )}

      <DentistStatsGrid stats={stats} path={path} />

      {can('appointments.view') && (
        <div className="card !p-5">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold text-clinic-heading">Today&apos;s schedule</h2>
              <p className="mt-0.5 text-xs text-clinic-muted">Upcoming visits for today</p>
            </div>
            <Link to={path('/schedule')} className="btn-ghost btn-sm staff-chart-action shrink-0">
              View Details
            </Link>
          </div>
          <QueryState
            isLoading={schedule.isLoading}
            isError={schedule.isError}
            error={schedule.error}
            isEmpty={todayAppts.length === 0}
            emptyTitle="No appointments today"
            onRetry={() => schedule.refetch()}
          >
            <ul className="divide-y divide-slate-100">
              {todayAppts.slice(0, 6).map((appt) => (
                <li key={appt.id} className="flex justify-between gap-3 py-3 text-sm">
                  <div>
                    <p className="font-medium text-clinic-heading">
                      {formatTime(appt.start_time)} — {appt.patient?.full_name || appt.patient?.email}
                    </p>
                    <p className="text-clinic-subtle">
                      {(appt.procedures || []).map((p) => p.name).join(', ')} ·{' '}
                      {formatDuration(appt.total_duration_minutes)}
                    </p>
                  </div>
                  {appt.patient?.id && (
                    <Link to={path(`/patients/${appt.patient.id}`)} className="btn-ghost btn-sm shrink-0">
                      Chart
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </QueryState>
        </div>
      )}
    </div>
  );
}
