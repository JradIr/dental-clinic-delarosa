import { useState } from 'react';
import PageHeader from '../../components/common/PageHeader';
import QueryState from '../../components/common/QueryState';
import BillingBalanceSummary from '../../components/patient/BillingBalanceSummary';
import BillingCard from '../../components/patient/BillingCard';
import GcashPayModal from '../../components/payments/GcashPayModal';
import BillingReceiptModal from '../../components/billing/BillingReceiptModal';
import ReceiptButton from '../../components/billing/ReceiptButton';
import PaymentSubmissionHistory from '../../components/payments/PaymentSubmissionHistory';
import { CardListSkeleton, TableSkeleton } from '../../components/patient/PatientSkeletons';
import { useBilling } from '../../hooks/useBilling';
import { useAuth } from '../../hooks/useAuth';
import { formatDate, formatPrice } from '../../utils/formatters';
import { isVoidedReservationBill, patientBillingStatus } from '../../utils/appointmentStatus';

export default function PatientBillingPage() {
  const { user } = useAuth();
  const billing = useBilling();
  const records = billing.data || [];
  const totalBalance = records.reduce(
    (sum, b) => (isVoidedReservationBill(b) ? sum : sum + Number(b.balance)),
    0,
  );
  const [payRecord, setPayRecord] = useState(null);
  const [receiptRecord, setReceiptRecord] = useState(null);
  const patientName = user?.full_name || user?.email || '';

  return (
    <div className="patient-page">
      <PageHeader
        kicker="Payments"
        title="Billing"
        subtitle="Balances, GCash payments, and receipts"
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
        <div>
        <div className="patient-record-list md:hidden">
          {records.map((b) => (
            <BillingCard key={b.id} record={b} onPay={setPayRecord} onPrintReceipt={setReceiptRecord} />
          ))}
        </div>

        <div className="hidden overflow-x-auto md:block">
          <table className="patient-table">
            <thead>
              <tr>
                {['Date', 'Amount', 'Paid', 'Balance', 'Status', ''].map((h) => (
                  <th key={h || 'actions'}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {records.map((b) => {
                const balance = Number(b.balance);
                const hasBalance = balance > 0 && !isVoidedReservationBill(b);
                const paymentStatus = patientBillingStatus(b);
                return (
                  <tr key={b.id}>
                    <td>
                      {b.appointment_date
                        ? formatDate(b.appointment_date)
                        : formatDate(b.created_at?.slice(0, 10))}
                    </td>
                    <td className="font-medium">{formatPrice(b.total_amount)}</td>
                    <td className="font-medium text-emerald-700">
                      {formatPrice(b.amount_paid)}
                    </td>
                    <td>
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
                    <td>
                      <span className={`badge ${paymentStatus.badgeClass}`}>
                        {paymentStatus.label}
                      </span>
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-2">
                        {hasBalance && (
                          <button
                            type="button"
                            className="btn-primary btn-sm"
                            onClick={() => setPayRecord(b)}
                          >
                            Pay with GCash
                          </button>
                        )}
                        <ReceiptButton
                          record={b}
                          onClick={setReceiptRecord}
                          className="btn-ghost btn-sm"
                          label="Receipt"
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        </div>
      </QueryState>

      <PaymentSubmissionHistory />

      <GcashPayModal
        open={Boolean(payRecord)}
        onClose={() => setPayRecord(null)}
        billingRecord={payRecord}
      />

      <BillingReceiptModal
        open={Boolean(receiptRecord)}
        record={receiptRecord}
        patientName={patientName}
        onClose={() => setReceiptRecord(null)}
      />
    </div>
  );
}
