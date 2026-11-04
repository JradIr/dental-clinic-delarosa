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
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cash-clinic-title"
        className="w-full max-w-md rounded-xl bg-white p-5 shadow-lg"
      >
        <h2 id="cash-clinic-title" className="text-lg font-semibold text-clinic-heading">
          Pay at the clinic (cash)
        </h2>
        <p className="mt-2 text-sm text-clinic-body">
          You will pay the receptionist at the clinic. Your balance stays unpaid until then.
        </p>
        <ErrorMessage message={error} />
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="btn-ghost btn-sm" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button
            type="button"
            className="btn-primary btn-sm"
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
