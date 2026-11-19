import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import AppointmentCalendar from '../patient/AppointmentCalendar';
import TimeSlotPicker from '../patient/TimeSlotPicker';
import ErrorMessage from '../common/ErrorMessage';
import { ButtonPending } from '../common/LoadingSpinner';
import { useSlots } from '../../hooks/useAppointments';
import { formatDate, formatTime, parseApiError } from '../../utils/formatters';
import { bracesRescheduleMaxDate } from '../../utils/bracesSchedule';
import { toApiDate } from '../../utils/clinicDates';

export default function BracesVisitRequestModal({
  open,
  visit,
  onClose,
  onSubmit,
  submitting,
  error,
}) {
  const [kind, setKind] = useState('cancel');
  const [reason, setReason] = useState('');
  const [selectedDate, setSelectedDate] = useState(null);
  const [startTime, setStartTime] = useState('');
  const [validationError, setValidationError] = useState('');

  const duration = visit?.total_duration_minutes || 0;
  const dateStr = selectedDate ? toApiDate(selectedDate) : null;
  const slots = useSlots(dateStr, duration, Boolean(open && kind === 'reschedule' && selectedDate));

  useEffect(() => {
    if (!open) return;
    setKind('cancel');
    setReason('');
    setSelectedDate(null);
    setStartTime('');
    setValidationError('');
  }, [open, visit?.appointment_id]);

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

  if (!open || !visit || typeof document === 'undefined') return null;

  const handleDate = (date) => {
    setSelectedDate(date);
    setStartTime('');
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    setValidationError('');
    if (!reason.trim()) {
      setValidationError('Enter a reason.');
      return;
    }
    if (kind === 'reschedule') {
      if (!selectedDate || !startTime) {
        setValidationError('Choose a new date and an open time.');
        return;
      }
    }
    onSubmit({
      request_type: kind,
      reason: reason.trim(),
      ...(kind === 'reschedule'
        ? {
            requested_date: toApiDate(selectedDate),
            requested_start_time: startTime,
          }
        : {}),
    });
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
        aria-labelledby="braces-request-title"
        className="relative flex max-h-[100dvh] w-full max-w-lg flex-col overflow-hidden bg-[var(--color-surface,#fff)] shadow-xl sm:max-h-[min(90vh,100dvh)] sm:rounded-2xl"
      >
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-[max(1.25rem,env(safe-area-inset-top,0px))] pb-3 sm:px-6 sm:pt-6">
          <h2 id="braces-request-title" className="text-xl font-bold text-clinic-heading">
            Braces visit request
          </h2>
          <p className="mt-1 text-sm text-clinic-subtle">
            {formatDate(visit.date)}
            {visit.start_time ? ` · ${formatTime(visit.start_time)}` : ''}. The visit stays booked
            until the clinic confirms.
          </p>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              className={kind === 'cancel' ? 'btn-primary min-h-11' : 'btn-outline min-h-11'}
              onClick={() => setKind('cancel')}
            >
              Cancel
            </button>
            <button
              type="button"
              className={kind === 'reschedule' ? 'btn-primary min-h-11' : 'btn-outline min-h-11'}
              onClick={() => setKind('reschedule')}
            >
              Reschedule
            </button>
          </div>

          {kind === 'reschedule' ? (
            <div className="mt-4 space-y-4">
              <AppointmentCalendar
                selectedDate={selectedDate}
                onSelectDate={handleDate}
                maxDate={bracesRescheduleMaxDate()}
              />
              <TimeSlotPicker
                totalDurationMinutes={duration}
                selectedDate={selectedDate}
                selectedProcedures={[{ name: 'Braces / Orthodontics' }]}
                slots={slots.data?.slots || []}
                slotsMessage={slots.data?.message || ''}
                dailyFull={Boolean(slots.data?.daily_full)}
                loading={slots.isLoading}
                pencilHours={4}
                totalAmount={0}
                booking={submitting}
                mode="reschedule"
                onSelectSlot={setStartTime}
                onRefresh={() => slots.refetch()}
                serviceName="Braces / Orthodontics"
              />
              {startTime ? (
                <p className="text-sm text-clinic-heading">
                  Requested time: {formatTime(startTime)}
                </p>
              ) : null}
            </div>
          ) : null}

          <ErrorMessage
            message={validationError || (typeof error === 'string' ? error : parseApiError(error))}
          />
        </div>

        <div className="sticky bottom-0 z-10 shrink-0 border-t border-clinic-100 bg-[var(--color-surface,#fff)] px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] sm:px-6">
          <label className="label">
            Reason
            <textarea
              className="input min-h-20"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={500}
              required
            />
          </label>
          <div className="mt-3 flex flex-col gap-2">
            <button type="submit" className="btn-primary min-h-12 w-full" disabled={submitting}>
              {submitting ? (
                <ButtonPending pending pendingLabel="Sending request">
                  Confirm request
                </ButtonPending>
              ) : (
                'Confirm request'
              )}
            </button>
            <button
              type="button"
              className="btn-ghost min-h-12 w-full"
              onClick={onClose}
              disabled={submitting}
            >
              Go back
            </button>
          </div>
        </div>
      </form>
    </div>,
    document.body,
  );
}
