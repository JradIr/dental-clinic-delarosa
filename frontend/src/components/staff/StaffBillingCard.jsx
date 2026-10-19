import { formatDate, formatPrice } from '../../utils/formatters';
import { getPaymentStatusLabel, getStatusBadgeClass, isVoidedReservationBill } from '../../utils/appointmentStatus';
import { PAYMENT_METHODS } from '../../utils/constants';
import ReceiptButton from '../billing/ReceiptButton';
import { decimalInputProps, sanitizeDecimalInput } from '../../utils/numericInput';

const PAYMENT_STATUSES = ['unpaid', 'partial', 'paid'];

export default function StaffBillingCard({ record, onPaymentUpdate, updating, onPrintReceipt }) {
  const date = record.appointment_date
    ? formatDate(record.appointment_date)
    : formatDate(record.created_at?.slice(0, 10));

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold text-clinic-heading">
            {record.patient?.full_name || record.patient?.email || '—'}
          </p>
          <p className="mt-0.5 text-sm text-clinic-subtle">{date}</p>
        </div>
        <p className="shrink-0 text-lg font-bold text-clinic-heading">{formatPrice(record.total_amount)}</p>
      </div>

      {record.description && (
        <p className="mt-2 text-sm text-clinic-body">{record.description}</p>
      )}

      <div className="mt-3 text-sm">
        <span className="text-clinic-subtle">Balance</span>
        <p className="font-medium text-clinic-heading">{formatPrice(record.balance)}</p>
      </div>

      <div className="mt-4 space-y-3">
        <label className="label">
          Payment method
          <select
            className="input"
            value={record.payment_method || ''}
            disabled={updating}
            onChange={(e) => onPaymentUpdate(record.id, 'payment_method', e.target.value)}
          >
            {PAYMENT_METHODS.map((m) => (
              <option key={m.value || 'unset'} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
        <label className="label">
          Amount paid
          <input
            className="input"
            {...decimalInputProps()}
            defaultValue={record.amount_paid}
            disabled={updating}
            onChange={(e) => {
              e.target.value = sanitizeDecimalInput(e.target.value);
            }}
            onBlur={(e) => {
              const val = e.target.value;
              if (val !== String(record.amount_paid)) {
                onPaymentUpdate(record.id, 'amount_paid', val);
              }
            }}
          />
        </label>
        {isVoidedReservationBill(record) ? (
          <p className="label">
            Payment status
            <span className={`badge mt-1 ${getStatusBadgeClass('void')}`}>
              {getPaymentStatusLabel('void')}
            </span>
          </p>
        ) : (
          <label className="label">
            Payment status
            <select
              className="input"
              value={record.payment_status}
              disabled={updating}
              onChange={(e) => onPaymentUpdate(record.id, 'payment_status', e.target.value)}
            >
              {PAYMENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {getPaymentStatusLabel(s)}
                </option>
              ))}
            </select>
          </label>
        )}
        {onPrintReceipt && (
          <ReceiptButton record={record} onClick={onPrintReceipt} className="btn-outline w-full" />
        )}
      </div>
    </article>
  );
}
