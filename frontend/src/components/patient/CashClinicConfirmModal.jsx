import ErrorMessage from '../common/ErrorMessage';
import { ButtonPending } from '../common/LoadingSpinner';

export default function CashClinicConfirmModal({
  open,
  onClose,
  onConfirm,
  submitting,
  error,
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center px-3 pt-3 pb-[calc(4.75rem+env(safe-area-inset-bottom))] sm:px-4 lg:items-center lg:p-4">
      <button
        type="button"
        className="absolute inset-0 bg-black/50"
        onClick={onClose}
        aria-label="Close"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cash-clinic-title"
        className="relative flex w-full max-w-md flex-col overflow-hidden rounded-xl bg-white shadow-lg max-h-[calc(100dvh-4.75rem-env(safe-area-inset-bottom)-1.5rem)] lg:max-h-[90vh]"
      >
        <div className="min-h-0 overflow-y-auto p-5 pb-3">
          <h2 id="cash-clinic-title" className="text-lg font-semibold text-clinic-heading">
            Pay at the clinic (cash)
          </h2>
          <p className="mt-2 text-sm text-clinic-body">
            You will pay the receptionist at the clinic. Your balance stays unpaid until then.
          </p>
          <ErrorMessage message={error} />
        </div>
        <div className="flex shrink-0 flex-col gap-2 border-t border-clinic-100 bg-white px-5 py-3 sm:flex-row sm:justify-end">
          <button type="button" className="btn-ghost btn-sm min-h-11" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button
            type="button"
            className="btn-primary btn-sm min-h-11"
            onClick={onConfirm}
            disabled={submitting}
          >
            <ButtonPending pending={submitting} pendingLabel="Saving…">
              Confirm cash
            </ButtonPending>
          </button>
        </div>
      </div>
    </div>
  );
}
