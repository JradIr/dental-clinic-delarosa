import { useState } from 'react';
import { formatDurationShort, formatPrice, formatTime } from '../../utils/formatters';
import BookAppointmentConfirmModal from './BookAppointmentConfirmModal';

export default function TimeSlotPicker({
  totalDurationMinutes,
  selectedDate,
  selectedProcedures,
  slots,
  slotsMessage,
  dailyFull,
  loading,
  pencilHours,
  totalAmount,
  booking,
  onBook,
  onRefresh,
  mode = 'book',
  onSelectSlot,
  autoMatchLabel,
  showPaidOption = false,
  dentistName = '',
  notes = '',
  serviceName = '',
}) {
  const [pendingBook, setPendingBook] = useState(null);
  const procedureLabel = selectedProcedures.map((p) => p.name).join(', ');
  const durationLabel = autoMatchLabel || formatDurationShort(totalDurationMinutes);
  const resolvedServiceName = serviceName || procedureLabel;

  const requestBook = (bookingType, slot) => {
    if (booking) return;
    setPendingBook({
      bookingType,
      startTime: slot.start_time,
      endTime: slot.end_time,
    });
  };

  const closeConfirm = () => setPendingBook(null);

  const confirmBook = () => {
    if (!pendingBook) return;
    const { bookingType, startTime } = pendingBook;
    setPendingBook(null);
    onBook(bookingType, startTime);
  };

  if (!totalDurationMinutes) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-clinic-subtle time-slot-placeholder">
        Select a procedure above — compatible times will appear here automatically.
      </div>
    );
  }

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-clinic-subtle time-slot-placeholder">
        Finding compatible times for your {durationLabel} appointment…
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="min-w-0 text-sm text-clinic-body">
          Auto-matched · {durationLabel} ·{' '}
          {showPaidOption
            ? 'Cash stays a pencil hold until the clinic confirms it'
            : `Book now to hold the slot for ${pencilHours} hours. Choose GCash or cash on the pending appointment.`}
        </p>
        <button type="button" className="btn-ghost btn-sm shrink-0 self-start sm:self-auto" onClick={onRefresh}>
          ↻ Refresh
        </button>
      </div>

      {slotsMessage && (
        <p className={`text-sm ${dailyFull ? 'text-amber-800' : 'text-clinic-700'}`}>
          {slotsMessage}
        </p>
      )}

      {slots.length > 0 && (
        <div className="time-slot-list">
          {slots.map((slot) => (
            <article
              key={slot.start_time}
              className="time-slot flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <h3 className="font-semibold text-clinic-heading">
                  {formatTime(slot.start_time)} – {formatTime(slot.end_time)}{' '}
                  <span className="font-normal text-clinic-subtle">({formatDurationShort(totalDurationMinutes)})</span>
                </h3>
                <p className="mt-1 text-sm text-clinic-body">{procedureLabel}</p>
                <p className="text-sm font-medium text-clinic-heading">Total: {formatPrice(totalAmount)}</p>
                <span className="badge mt-2 bg-emerald-100 text-emerald-800">Compatible · Available</span>
              </div>
              <div className="flex w-full flex-col gap-2 sm:w-56 sm:shrink-0">
                {mode === 'reschedule' ? (
                  <button
                    type="button"
                    className="btn-primary min-h-12 w-full px-4 py-3 text-base"
                    disabled={booking}
                    onClick={() => onSelectSlot?.(slot.start_time)}
                  >
                    Use this time
                  </button>
                ) : showPaidOption ? (
                  <>
                    <button
                      type="button"
                      className="btn-primary min-h-12 w-full px-4 py-3 text-base"
                      disabled={booking}
                      onClick={() => requestBook('paid', slot)}
                    >
                      Pay with Cash
                    </button>
                    <button
                      type="button"
                      className="inline-flex min-h-12 w-full items-center justify-center rounded-lg border border-amber-700 bg-amber-400 px-4 py-3 text-base font-semibold text-amber-950 transition-colors hover:bg-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                      disabled={booking}
                      onClick={() => requestBook('pencil', slot)}
                    >
                      Pencil temporary ({pencilHours}hrs)
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="btn-primary min-h-12 w-full px-4 py-3 text-base"
                    disabled={booking}
                    onClick={() => requestBook('pencil', slot)}
                  >
                    Book
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <BookAppointmentConfirmModal
        open={Boolean(pendingBook)}
        onClose={closeConfirm}
        onConfirm={confirmBook}
        serviceName={resolvedServiceName}
        dentistName={dentistName}
        date={selectedDate}
        startTime={pendingBook?.startTime}
        endTime={pendingBook?.endTime}
        durationMinutes={totalDurationMinutes}
        price={totalAmount}
        notes={notes}
        patientHoldNotice={!showPaidOption}
      />

      {slots.length === 0 && !slotsMessage && selectedDate && (
        <p className="text-sm text-clinic-subtle">No compatible times on this date. Try another day.</p>
      )}
    </div>
  );
}
