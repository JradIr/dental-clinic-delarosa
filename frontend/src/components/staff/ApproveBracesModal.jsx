import { useEffect, useState } from 'react';
import ErrorMessage from '../common/ErrorMessage';
import { ButtonPending } from '../common/LoadingSpinner';
import { PAYMENT_METHODS } from '../../utils/constants';
import { formatPrice } from '../../utils/formatters';

export default function ApproveBracesModal({ open, record, onClose, onConfirm, submitting, error }) {
  const [paymentMethod, setPaymentMethod] = useState('');

  useEffect(() => {
    if (open) setPaymentMethod('');
  }, [open, record?.id]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose, submitting]);

  if (!open || !record) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!paymentMethod) return;
    onConfirm({ payment_method: paymentMethod });
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center p-4 sm:items-center">
      <button
        type="button"
        className="absolute inset-0 bg-black/50"
        onClick={submitting ? undefined : onClose}
        aria-label="Close"
        disabled={submitting}
      />
      <div
        role="dialog"
        aria-modal="true"
        className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
      >
        <h2 className="text-xl font-bold text-clinic-heading">Approve down payment</h2>
        <p className="mt-1 text-sm text-clinic-subtle">
          Create a paid billing record for{' '}
          <strong>{record.patient?.full_name || record.patient?.email}</strong>.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="rounded-lg border border-clinic-100 bg-clinic-50 px-4 py-3 text-sm">
            <p className="font-semibold text-clinic-heading">{formatPrice(record.amount)}</p>
            <p className="mt-0.5 text-clinic-subtle">{record.description || 'Braces down payment'}</p>
          </div>

          <label className="label">
            Payment method received
            <select
              className="input"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              disabled={submitting}
              required
            >
              <option value="" disabled>
                Choose cash, GCash, or other
              </option>
              {PAYMENT_METHODS.filter((m) => m.value).map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-xs text-clinic-subtle">
              Choose how this down payment was received.
            </span>
          </label>

          <ErrorMessage message={error} />

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" className="btn-ghost" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn-primary min-h-12 px-5 text-base" disabled={submitting || !paymentMethod}>
              <ButtonPending pending={submitting} pendingLabel="Approving…">
                Approve & create bill
              </ButtonPending>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
