import { useEffect } from 'react';
import BillingReceiptPreview from './BillingReceiptPreview';
import {
  canPrintReceipt,
  downloadBillingReceipt,
  printBillingReceipt,
} from '../../utils/billingReceipt';

export default function BillingReceiptModal({ open, record, patientName, onClose }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open || !record) return null;

  const printable = canPrintReceipt(record);

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center px-4 pt-4 pb-[calc(4.125rem+env(safe-area-inset-bottom,0px)+1rem)] lg:items-center lg:p-4">
      <button
        type="button"
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-[1px]"
        onClick={onClose}
        aria-label="Close"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="billing-receipt-title"
        className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--color-border)] px-5 py-4">
          <div>
            <h2 id="billing-receipt-title" className="text-base font-semibold text-clinic-heading">
              Payment receipt
            </h2>
            <p className="mt-0.5 text-xs text-clinic-muted">Preview before saving or printing</p>
          </div>
          <button
            type="button"
            className="rounded-lg p-2 text-clinic-muted hover:bg-[var(--color-clinic-50)] hover:text-clinic-heading"
            onClick={onClose}
            aria-label="Close dialog"
          >
            ✕
          </button>
        </div>

        <div className="p-5">
          <BillingReceiptPreview record={record} patientName={patientName} />
        </div>

        <div className="border-t border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-5 py-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <button type="button" className="btn-ghost sm:mr-auto" onClick={onClose}>
              Close
            </button>
            <button
              type="button"
              className="btn-outline"
              disabled={!printable}
              onClick={() => downloadBillingReceipt(record, { patientName })}
            >
              Download
            </button>
            <button
              type="button"
              className="btn-primary"
              disabled={!printable}
              onClick={() => printBillingReceipt(record, { patientName })}
            >
              Save as PDF
            </button>
          </div>
          <p className="mt-3 text-center text-[11px] leading-relaxed text-clinic-muted sm:text-left">
            Sa print dialog, piliin ang <span className="font-medium text-clinic-body">Save as PDF</span>{' '}
            bilang destination. Kung hindi gumana, gamitin ang Download.
          </p>
        </div>
      </div>
    </div>
  );
}
