import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { formatDate, formatDuration, formatPrice, formatTime } from '../../utils/formatters';

function Detail({ label, value }) {
  if (!value) return null;
  return (
    <div className="border-b border-clinic-100 py-2.5 last:border-0">
      <dt className="text-xs font-semibold uppercase tracking-wide text-clinic-subtle">{label}</dt>
      <dd className="mt-0.5 text-sm text-clinic-heading">{value}</dd>
    </div>
  );
}

export default function BookAppointmentConfirmModal({
  open,
  onClose,
  onConfirm,
  serviceName,
  dentistName,
  date,
  startTime,
  endTime,
  durationMinutes,
  price,
  notes,
  patientHoldNotice = false,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        className="absolute inset-0 bg-black/50"
        onClick={onClose}
        aria-label="Close"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="book-confirm-title"
        className="relative flex max-h-[100dvh] w-full max-w-lg flex-col overflow-hidden bg-[var(--color-surface,#fff)] shadow-xl sm:max-h-[min(90vh,100dvh)] sm:rounded-2xl"
      >
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-[max(1.25rem,env(safe-area-inset-top,0px))] pb-3 sm:px-6 sm:pt-6">
          <h2 id="book-confirm-title" className="text-xl font-bold text-clinic-heading">
            Confirm appointment
          </h2>
          <p className="mt-1 text-sm text-clinic-subtle">
            Review these details. The visit is saved only after you confirm.
          </p>
          <dl className="mt-4">
            <Detail label="Service" value={serviceName} />
            <Detail label="Dentist" value={dentistName} />
            <Detail label="Date" value={date ? formatDate(date) : ''} />
            <Detail
              label="Time"
              value={
                startTime
                  ? `${formatTime(startTime)}${endTime ? ` – ${formatTime(endTime)}` : ''}`
                  : ''
              }
            />
            <Detail label="Duration" value={durationMinutes ? formatDuration(durationMinutes) : ''} />
            <Detail label="Price" value={price != null && price !== '' ? formatPrice(price) : ''} />
            {notes?.trim() ? <Detail label="Notes" value={notes.trim()} /> : null}
          </dl>
          {patientHoldNotice ? (
            <p className="mt-3 text-sm text-clinic-body">
              This holds the slot. GCash or cash is chosen afterward on the appointment.
            </p>
          ) : null}
        </div>
        <div className="sticky bottom-0 z-10 shrink-0 border-t border-clinic-100 bg-[var(--color-surface,#fff)] px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] sm:px-6">
          <div className="flex flex-col gap-2">
            <button type="button" className="btn-primary min-h-12 w-full" onClick={onConfirm}>
              Confirm
            </button>
            <button type="button" className="btn-ghost min-h-12 w-full" onClick={onClose}>
              Go back
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
