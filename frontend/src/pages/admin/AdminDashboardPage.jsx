import { useState } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader';
import AdminStatsGrid from '../../components/admin/AdminStatsGrid';
import AdminDashboardCharts from '../../components/admin/AdminDashboardCharts';
import { useAuth } from '../../hooks/useAuth';
import { usePermission } from '../../hooks/usePermission';
import { useStaffPaths } from '../../hooks/useStaffPaths';
import { useDashboardStats } from '../../hooks/useReports';

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const { can } = usePermission();
  const { path } = useStaffPaths();
  const statsQuery = useDashboardStats(can('reports.view'));
  const [patientsViewReset, setPatientsViewReset] = useState(0);

  const stats = {
    isLoading: statsQuery.isLoading,
    todayCount: statsQuery.data?.today_appointments,
    pencilCount: statsQuery.data?.pencil_booked,
    waitingCount: statsQuery.data?.waiting_list_count,
    outstandingBalance: Number(statsQuery.data?.outstanding_balance || 0),
    outstandingRecordCount: statsQuery.data?.outstanding_records,
    revenueToday: Number(statsQuery.data?.revenue_today || 0),
    revenueMonth: Number(statsQuery.data?.revenue_month || 0),
    totalPatients: statsQuery.data?.total_patients,
    activePatients: statsQuery.data?.active_patients,
    newPatientsMonth: statsQuery.data?.new_patients_month,
  };

  const pencilCount = stats.pencilCount || 0;
  const pendingDownPayments = statsQuery.data?.pending_down_payments || 0;

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title="Admin Dashboard"
        subtitle={`Welcome, ${user?.first_name || user?.email} · Live stats refresh every 60s`}
        actions={
          <button
            type="button"
            className="btn-outline btn-sm"
            onClick={() => {
              setPatientsViewReset((n) => n + 1);
              statsQuery.refetch();
            }}
          >
            Refresh now
          </button>
        }
      />

      {can('reports.view') && (
        <>
          <AdminStatsGrid stats={stats} path={path} patientsViewReset={patientsViewReset} />
          <AdminDashboardCharts />
        </>
      )}

      {(pencilCount > 0 || pendingDownPayments > 0) && (
        <div className="grid gap-4 sm:grid-cols-2">
          {pencilCount > 0 && (
            <Link
              to={`${path('/appointments')}?status=pencil_booked`}
              className="card border-orange-200 bg-orange-50 hover:shadow-md"
            >
              <p className="font-semibold text-orange-900">
                {pencilCount} pencil (temporary) booking
                {pencilCount !== 1 ? 's' : ''} need review
              </p>
            </Link>
          )}
          {pendingDownPayments > 0 && (
            <Link to={path('/braces-approvals')} className="card border-purple-200 bg-purple-50 hover:shadow-md">
              <p className="font-semibold text-purple-900">
                {pendingDownPayments} braces down payment
                {pendingDownPayments !== 1 ? 's' : ''} pending
              </p>
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
