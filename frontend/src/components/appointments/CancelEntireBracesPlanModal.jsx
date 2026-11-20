import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import ErrorMessage from '../common/ErrorMessage';
import { ButtonPending } from '../common/LoadingSpinner';

export default function CancelEntireBracesPlanModal({
  open,
  onClose,
  onSubmit,
  submitting,
  error,
}) {
  const [reason, setReason] = useState('');
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    if (!open) return;
    setReason('');
    setValidationError('');
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape' && !submitting) onClose();
    };
    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose, submitting]);

  if (!open || typeof document === 'undefined') return null;

  const handleSubmit = (event) => {
    event.preventDefault();
    const text = reason.trim();
    if (!text) {
      setValidationError('Enter the reason the patient gave.');
      return;
    }
    onSubmit(text);
  };

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        className="absolute inset-0 bg-black/50"
        onClick={() => {
          if (!submitting) onClose();
        }}
        aria-label="Close"
      />
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cancel-braces-plan-title"
        className="relative flex max-h-[100dvh] w-full max-w-lg flex-col overflow-hidden bg-[var(--color-surface,#fff)] shadow-xl sm:max-h-[min(90vh,100dvh)] sm:rounded-2xl"
      >
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-[max(1.25rem,env(safe-area-inset-top,0px))] pb-3 sm:px-6 sm:pt-6">
          <h2 id="cancel-braces-plan-title" className="text-xl font-bold text-clinic-heading">
            Cancel entire plan
          </h2>
          <p className="mt-1 text-sm text-clinic-subtle">
            Remaining pending, on-hold, and confirmed visits in this plan are cancelled now.
            Completed visits and skipped Sundays stay as they are.
          </p>
          <ErrorMessage message={validationError || error} />
          <label className="label mt-4">
            Reason the patient gave
            <textarea
              className="input min-h-[7rem]"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              disabled={submitting}
              required
            />
          </label>
        </div>
        <div className="flex shrink-0 gap-2 border-t border-clinic-100 bg-[var(--color-surface,#fff)] px-4 py-3 pb-[max(0.75rem,calc(env(safe-area-inset-bottom,0px)+4.75rem))] sm:px-6 sm:pb-4">
          <button
            type="button"
            className="btn-outline min-h-11 flex-1"
            onClick={onClose}
            disabled={submitting}
          >
            Back
          </button>
          <button type="submit" className="btn-primary min-h-11 flex-1" disabled={submitting}>
            <ButtonPending pending={submitting} pendingLabel="Cancelling…">
              Cancel remaining visits
            </ButtonPending>
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
