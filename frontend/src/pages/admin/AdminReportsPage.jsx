import { useState } from 'react';
import PageHeader from '../../components/common/PageHeader';
import QueryState from '../../components/common/QueryState';
import PaymentDetailsModal from '../../components/reports/PaymentDetailsModal';
import BarChart from '../../components/reports/BarChart';
import { useReports } from '../../hooks/useReports';
import { formatDate, formatPrice } from '../../utils/formatters';

const PERIODS = [
  { value: 'daily', label: 'Today' },
  { value: 'weekly', label: 'This week' },
  { value: 'monthly', label: 'This month' },
  { value: 'quarterly', label: 'This quarter' },
];

const PAYMENT_METHOD_LABELS = {
  gcash: 'GCash',
  cash: 'Cash',
  other: 'Other',
};

const DISPLAY_PAYMENT_METHODS = ['cash', 'gcash', 'other'];

export default function AdminReportsPage() {
  const [period, setPeriod] = useState('monthly');
  const [detailsOpen, setDetailsOpen] = useState(false);
  const report = useReports({ period });
  const data = report.data;

  return (
    <div className="space-y-6">
      <PageHeader title="Reports & Analytics" subtitle="Clinic performance summaries" />

      <div className="card flex flex-wrap gap-3">
        {PERIODS.map((p) => (
          <button
            key={p.value}
            type="button"
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              period === p.value ? 'bg-clinic-500 text-white' : 'clinical-muted-surface text-clinic-body'
            }`}
            onClick={() => setPeriod(p.value)}
          >
            {p.label}
          </button>
        ))}
      </div>

      <QueryState
        isLoading={report.isLoading}
        isError={report.isError}
        error={report.error}
        onRetry={() => report.refetch()}
      >
        {data && (
          <div className="space-y-8">
            <p className="text-sm text-clinic-subtle">
              {formatDate(data.from)} — {formatDate(data.to)}
            </p>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              <div className="card">
                <p className="text-sm text-clinic-subtle">Appointments</p>
                <p className="text-2xl font-bold text-clinic-700">{data.appointments_total}</p>
              </div>
              <div className="card">
                <p className="text-sm text-clinic-subtle">Completed visits</p>
                <p className="text-2xl font-bold text-emerald-700">{data.appointments_completed}</p>
              </div>
              <div className="card">
                <p className="text-sm text-clinic-subtle">Revenue collected</p>
                <p className="text-2xl font-bold text-emerald-700">{formatPrice(data.revenue_collected)}</p>
              </div>
              <div className="card">
                <p className="text-sm text-clinic-subtle">Cancellation fees</p>
                <p className="text-2xl font-bold text-red-600">{formatPrice(data.cancellation_fees)}</p>
              </div>
            </div>

            {data.revenue_by_method && (
              <div className="card space-y-4">
                <h2 className="font-semibold text-clinic-heading">Income by payment source</h2>
                <div className="grid gap-6 sm:grid-cols-3">
                  {DISPLAY_PAYMENT_METHODS.map((method) => (
                    <div key={method} className="clinical-muted-surface rounded-lg px-4 py-3">
                      <p className="text-sm text-clinic-subtle">
                        {PAYMENT_METHOD_LABELS[method]}
                      </p>
                      <p className="text-xl font-bold text-clinic-heading">
                        {formatPrice(data.revenue_by_method[method] || 0)}
                      </p>
                    </div>
                  ))}
                </div>
                {data.gcash_verifications && (
                  <p className="text-sm text-clinic-subtle">
                    GCash verifications approved: {data.gcash_verifications.approved_count} (
                    {formatPrice(data.gcash_verifications.approved_total)})
                  </p>
                )}
                <button
                  type="button"
                  className="btn-outline btn-sm"
                  onClick={() => setDetailsOpen(true)}
                >
                  View payment details
                </button>
              </div>
            )}

            {data.daily_breakdown?.length > 0 && (
              <div className="card space-y-4">
                <h2 className="font-semibold text-clinic-heading">Daily revenue</h2>
                <BarChart data={data.daily_breakdown} valueKey="revenue" formatValue={formatPrice} />
              </div>
            )}

            {data.daily_breakdown?.length > 0 && (
              <div className="card space-y-4">
                <h2 className="font-semibold text-clinic-heading">Daily appointments</h2>
                <BarChart data={data.daily_breakdown} valueKey="appointments" />
              </div>
            )}

            <div className="card">
              <h2 className="mb-3 font-semibold text-clinic-heading">Status breakdown</h2>
              <dl className="grid gap-2 sm:grid-cols-2">
                {Object.entries(data.appointment_counts || {}).map(([status, count]) => (
                  <div key={status} className="flex justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">
                    <dt className="capitalize text-clinic-body">{status.replace('_', ' ')}</dt>
                    <dd className="font-semibold text-clinic-heading">{count}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        )}
      </QueryState>

      <PaymentDetailsModal
        open={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        period={period}
        fromDate={data?.from}
        toDate={data?.to}
      />
    </div>
  );
}
