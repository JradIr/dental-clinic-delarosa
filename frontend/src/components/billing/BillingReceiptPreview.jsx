import { APP_NAME } from '../../utils/constants';
import {
  canPrintReceipt,
  formatPaymentMethodLabel,
  getReceiptPatientName,
  getReceiptServiceDate,
} from '../../utils/billingReceipt';
import { formatDate, formatPrice } from '../../utils/formatters';

function ReceiptLine({ label, value, mono = false, strong = false }) {
  return (
    <div className="flex items-baseline justify-between gap-6 py-2">
      <span className="shrink-0 text-xs tracking-wide text-slate-500">{label}</span>
      <span
        className={`text-right text-sm text-slate-800 ${mono ? 'font-mono text-xs' : ''} ${
          strong ? 'text-base font-semibold' : 'font-medium'
        }`}
      >
        {value}
      </span>
    </div>
  );
}

export default function BillingReceiptPreview({ record, patientName }) {
  if (!record) return null;

  const name = patientName || getReceiptPatientName(record);
  const serviceDate = getReceiptServiceDate(record);
  const billRef = record.payment_reference || `BDC-${record.id}`;
  const issuedAt = formatDate(new Date().toISOString().slice(0, 10));
  const balance = Number(record.balance);
  const paidInFull = balance <= 0;

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 bg-slate-50/80 px-6 py-5 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500">
          Official receipt
        </p>
        <h3 className="mt-2 text-lg font-semibold tracking-tight text-slate-900">{APP_NAME}</h3>
        <p className="mt-1 font-mono text-xs text-slate-500">{billRef}</p>
      </div>

      <div className="px-6 py-4">
        <ReceiptLine label="Issued" value={issuedAt} />
        <ReceiptLine label="Patient" value={name} />
        <ReceiptLine label="Service date" value={serviceDate} />
        <ReceiptLine label="Description" value={record.description || 'Dental services'} />

        <div className="my-3 border-t border-dashed border-slate-200" />

        <ReceiptLine label="Payment method" value={formatPaymentMethodLabel(record.payment_method)} />
        {record.gcash_reference && (
          <ReceiptLine label="Reference" value={record.gcash_reference} mono />
        )}

        <div className="my-3 border-t border-slate-200" />

        <ReceiptLine label="Total amount" value={formatPrice(record.total_amount)} />
        <ReceiptLine label="Amount paid" value={formatPrice(record.amount_paid)} />
        <ReceiptLine label="Balance" value={formatPrice(record.balance)} />

        <div className="mt-4 flex items-center justify-between border-t border-slate-900 pt-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Amount received
            </p>
            {paidInFull && (
              <p className="mt-0.5 text-xs text-slate-500">Paid in full</p>
            )}
          </div>
          <p className="text-xl font-semibold tabular-nums text-slate-900">
            {formatPrice(record.amount_paid)}
          </p>
        </div>
      </div>

      <div className="border-t border-slate-100 bg-slate-50/50 px-6 py-3 text-center">
        <p className="text-xs text-slate-500">Thank you for choosing {APP_NAME}.</p>
      </div>

      {!canPrintReceipt(record) && (
        <p className="border-t border-amber-100 bg-amber-50 px-6 py-2 text-center text-xs text-amber-800">
          No payment recorded yet.
        </p>
      )}
    </div>
  );
}
