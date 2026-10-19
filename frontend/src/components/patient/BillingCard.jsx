import { formatDate, formatPrice } from '../../utils/formatters';
import { isVoidedReservationBill, patientBillingStatus } from '../../utils/appointmentStatus';
import ReceiptButton from '../billing/ReceiptButton';

export default function BillingCard({ record, onPay, onPrintReceipt }) {
  const date = record.appointment_date
    ? formatDate(record.appointment_date)
    : formatDate(record.created_at?.slice(0, 10));
  const balance = Number(record.balance);
  const cancelled = isVoidedReservationBill(record);
  const hasBalance = balance > 0 && !cancelled;
  const paymentStatus = patientBillingStatus(record);

  return (
    <article>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-caption">{date}</p>
          <p className="mt-1 text-lg font-semibold text-clinic-heading">
            {formatPrice(record.total_amount)}
          </p>
          {record.payment_reference && (
            <p className="text-caption mt-1 font-mono">Ref: {record.payment_reference}</p>
          )}
        </div>
        <span className={`badge ${paymentStatus.badgeClass}`}>
          {paymentStatus.label}
        </span>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-caption font-semibold text-emerald-800">Paid</dt>
          <dd className="mt-0.5 font-bold text-emerald-700">{formatPrice(record.amount_paid)}</dd>
        </div>
        <div>
          <dt
            className={`text-caption font-semibold ${
              hasBalance ? 'text-amber-900' : 'text-emerald-800'
            }`}
          >
            Balance
          </dt>
          <dd
            className={`mt-0.5 font-bold ${
              hasBalance ? 'text-amber-700' : 'text-emerald-700'
            }`}
          >
            {formatPrice(record.balance)}
          </dd>
        </div>
      </dl>
      {record.has_pending_payment && (
        <p className="mt-3 text-xs font-medium text-amber-700">Payment proof pending review</p>
      )}
      {hasBalance && onPay && (
        <button type="button" className="btn-primary btn-sm mt-4 w-full" onClick={() => onPay(record)}>
          {record.has_pending_payment ? 'View payment status' : 'Pay with GCash'}
        </button>
      )}
      {onPrintReceipt && (
        <div className={hasBalance && onPay ? 'mt-2' : 'mt-4'}>
          <ReceiptButton
            record={record}
            onClick={onPrintReceipt}
            className="btn-ghost btn-sm w-full"
            label="View receipt"
          />
        </div>
      )}
    </article>
  );
}
