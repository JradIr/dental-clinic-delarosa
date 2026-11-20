import { useState } from 'react';
import AppointmentCalendar from '../patient/AppointmentCalendar';
import TimeSlotPicker from '../patient/TimeSlotPicker';
import ErrorMessage from '../common/ErrorMessage';
import { RescheduleReasonFields } from '../appointments/CancellationReasonDisplay';
import { useRescheduleStaffAppointment, useStaffSlots } from '../../hooks/useStaffAppointments';
import { formatDuration, parseApiError } from '../../utils/formatters';
import { toApiDate } from '../../utils/clinicDates';
import { validateRescheduleReason } from '../../utils/cancellationReasons';

export default function StaffReschedulePanel({ appointment, onSuccess, onCancel }) {
  const [selectedDate, setSelectedDate] = useState(null);
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [error, setError] = useState('');
  const dateStr = selectedDate ? toApiDate(selectedDate) : null;
  const slots = useStaffSlots(
    dateStr,
    appointment.total_duration_minutes,
    Boolean(selectedDate)
  );
  const rescheduleMutation = useRescheduleStaffAppointment();

  const handleReschedule = async (startTime) => {
    const reasonError = validateRescheduleReason(reason, details);
    if (reasonError) {
      setError(reasonError);
      return;
    }
    if (!selectedDate || !startTime) {
      setError('Select a new date and time slot.');
      return;
    }
    setError('');
    try {
      await rescheduleMutation.mutateAsync({
        id: appointment.id,
        data: {
          appointment_date: toApiDate(selectedDate),
          start_time: startTime,
          reschedule_reason: reason,
          reschedule_details: details.trim(),
        },
      });
      onSuccess?.();
    } catch (err) {
      setError(parseApiError(err));
    }
  };

  return (
    <div className="card space-y-4 !p-4 sm:!p-5">
      <h3 className="text-section-title">Reschedule appointment</h3>
      <p className="text-body text-clinic-subtle">
        Duration stays {formatDuration(appointment.total_duration_minutes)}. Pick a new date and
        time.
      </p>
      <RescheduleReasonFields
        reason={reason}
        details={details}
        onReasonChange={setReason}
        onDetailsChange={setDetails}
        disabled={rescheduleMutation.isPending}
      />
      <ErrorMessage message={error} />
      <AppointmentCalendar selectedDate={selectedDate} onSelectDate={setSelectedDate} />
      <TimeSlotPicker
        totalDurationMinutes={appointment.total_duration_minutes}
        selectedDate={selectedDate}
        selectedProcedures={appointment.procedures || []}
        slots={slots.data?.slots || []}
        slotsMessage={slots.data?.message || ''}
        dailyFull={Boolean(slots.data?.daily_full)}
        loading={slots.isLoading}
        pencilHours={4}
        totalAmount={appointment.total_amount}
        booking={rescheduleMutation.isPending}
        mode="reschedule"
        onSelectSlot={handleReschedule}
        onRefresh={() => slots.refetch()}
      />
      <button type="button" className="btn-ghost btn-sm" onClick={onCancel}>
        Cancel reschedule
      </button>
    </div>
  );
}
