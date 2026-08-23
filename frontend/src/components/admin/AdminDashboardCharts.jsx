import { Link } from 'react-router-dom';
import QueryState from '../common/QueryState';
import BarChart from '../reports/BarChart';
import DonutChart from '../reports/DonutChart';
import { useReports } from '../../hooks/useReports';
import { useStaffPaths } from '../../hooks/useStaffPaths';
import { formatPrice } from '../../utils/formatters';
import { getStatusLabel } from '../../utils/appointmentStatus';

const STATUS_COLORS = {
  confirmed: 'var(--portal-accent)',
  completed: 'color-mix(in srgb, var(--portal-accent) 72%, white)',
  pending: 'color-mix(in srgb, var(--portal-accent) 48%, white)',
  pencil_booked: 'color-mix(in srgb, var(--portal-accent) 35%, #fb923c)',
  cancelled: '#94a3b8',
  no_show: '#f87171',
};

export default function AdminDashboardCharts() {
  const report = useReports({ period: 'monthly' });
  const { path } = useStaffPaths();
  const data = report.data;

  const segments = Object.entries(data?.appointment_counts || {}).map(([status, value]) => ({
    label: getStatusLabel(status),
    value: Number(value) || 0,
    color: STATUS_COLORS[status] || 'color-mix(in srgb, var(--portal-accent) 40%, #94a3b8)',
  }));

  return (
    <div className="admin-dash-charts grid min-w-0 gap-4 lg:grid-cols-5">
      <section className="card admin-dash-charts__card min-w-0 w-full lg:col-span-3 !p-5">
        <div className="admin-dash-charts__head mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="font-semibold text-clinic-heading">Revenue Overview</h2>
            <p className="mt-0.5 text-xs text-clinic-muted">Monthly revenue (paid invoices)</p>
          </div>
          <Link to={path('/reports')} className="btn-ghost btn-sm staff-chart-action shrink-0">
            View Details
          </Link>
        </div>
        <QueryState
          isLoading={report.isLoading}
          isError={report.isError}
          error={report.error}
          isEmpty={!report.isLoading && !data?.daily_breakdown?.length}
          emptyTitle="No revenue this month"
          onRetry={() => report.refetch()}
        >
          <BarChart
            data={data?.daily_breakdown}
            valueKey="revenue"
            formatValue={formatPrice}
            showAxis
            alternateColors
          />
        </QueryState>
      </section>

      <section className="card admin-dash-charts__card min-w-0 w-full lg:col-span-2 !p-5">
        <div className="admin-dash-charts__head mb-4">
          <h2 className="font-semibold text-clinic-heading">Appointment Status</h2>
          <p className="mt-0.5 text-xs text-clinic-muted">Distribution of appointment statuses</p>
        </div>
        <QueryState
          isLoading={report.isLoading}
          isError={report.isError}
          error={report.error}
          onRetry={() => report.refetch()}
        >
          <DonutChart segments={segments} />
        </QueryState>
      </section>
    </div>
  );
}
