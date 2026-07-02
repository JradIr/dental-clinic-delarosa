import { useState } from 'react';
import PageHeader from '../../components/common/PageHeader';
import QueryState from '../../components/common/QueryState';
import BillingBalanceSummary from '../../components/patient/BillingBalanceSummary';
import BillingCard from '../../components/patient/BillingCard';
import GcashPayModal from '../../components/payments/GcashPayModal';
import { CardListSkeleton, TableSkeleton } from '../../components/patient/PatientSkeletons';
import { useBilling } from '../../hooks/useBilling';
import { formatDate, formatPrice } from '../../utils/formatters';
import { getStatusBadgeClass } from '../../utils/appointmentStatus';

export default function PatientBillingPage() {
  const billing = useBilling();
  const records = billing.data || [];
  const totalBalance = records.reduce((sum, b) => sum + Number(b.balance), 0);
  const [payRecord, setPayRecord] = useState(null);

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Billing"
        subtitle="View balances and pay with GCash"
      />

      <BillingBalanceSummary totalBalance={totalBalance} />

      <QueryState
        isLoading={billing.isLoading}
        isError={billing.isError}
        error={billing.error}
        isEmpty={records.length === 0}
        emptyTitle="No billing records"
        emptyDescription="Billing records are created when you book appointments."
        skeleton={
          <>
            <div className="md:hidden">
              <CardListSkeleton count={3} />
            </div>
            <TableSkeleton />
          </>
        }
        onRetry={() => billing.refetch()}
      >
        <div className="space-y-3 md:hidden">
          {records.map((b) => (
            <BillingCard key={b.id} record={b} onPay={setPayRecord} />
          ))}
        </div>

        <div className="hidden overflow-x-auto rounded-xl border border-clinic-100 bg-white md:block">
          <table className="min-w-full divide-y divide-clinic-100 text-sm">
            <thead className="bg-clinic-50">
              <tr>
                {['Date', 'Amount', 'Paid', 'Balance', 'Status', ''].map((h) => (
                  <th key={h || 'actions'} className="text-label px-4 py-3 text-left text-xs uppercase">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-clinic-50">
              {records.map((b) => {
                const balance = Number(b.balance);
                const hasBalance = balance > 0;
                return (
                  <tr key={b.id} className="hover:bg-clinic-50/60">
                    <td className="text-body px-4 py-3">
                      {b.appointment_date
                        ? formatDate(b.appointment_date)
                        : formatDate(b.created_at?.slice(0, 10))}
                    </td>
                    <td className="text-body px-4 py-3 font-medium">{formatPrice(b.total_amount)}</td>
                    <td className="px-4 py-3 font-medium text-emerald-700">
                      {formatPrice(b.amount_paid)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`font-bold ${
                          hasBalance ? 'text-amber-700' : 'text-emerald-700'
                        }`}
                      >
                        {formatPrice(b.balance)}
                      </span>
                      {b.has_pending_payment && (
                        <p className="text-caption mt-0.5 text-amber-700">Pending review</p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`badge ${getStatusBadgeClass(b.payment_status)}`}>
                        {b.payment_status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {hasBalance && (
                        <button
                          type="button"
                          className="btn-primary btn-sm"
                          onClick={() => setPayRecord(b)}
                        >
                          Pay with GCash
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </QueryState>

      <GcashPayModal
        open={Boolean(payRecord)}
        onClose={() => setPayRecord(null)}
        billingRecord={payRecord}
      />
    </div>
  );
}
