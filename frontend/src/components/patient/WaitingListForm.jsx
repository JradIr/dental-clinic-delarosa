import { useEffect, useState } from 'react';
import AppointmentCalendar from './AppointmentCalendar';
import ProcedureSelector from './ProcedureSelector';
import { ButtonPending } from '../common/LoadingSpinner';
import { useCompatibleSlots, useSlots } from '../../hooks/useAppointments';
import { lastOrdinaryBookableDate, toApiDate } from '../../utils/clinicDates';
import { formatTime } from '../../utils/formatters';

export default function WaitingListForm({ procedures = [], onSubmit, onCancel, loading }) {
  const [selectedProcedures, setSelectedProcedures] = useState([]);
  const [selectedDate, setSelectedDate] = useState(null);
  const [preferredStartTime, setPreferredStartTime] = useState('');
  const [notes, setNotes] = useState('');

  const dateParam = selectedDate ? toApiDate(selectedDate) : null;
  const hasProcedures = selectedProcedures.length > 0;
  const slotsQuery = useCompatibleSlots(
    selectedProcedures,
    dateParam,
    null,
    Boolean(dateParam) && hasProcedures
  );
  const openDayQuery = useSlots(dateParam, 30, Boolean(dateParam) && !hasProcedures);
  const timeQuery = hasProcedures ? slotsQuery : openDayQuery;
  const timeChoices = timeQuery.data?.start_times || [];

  const procedureKey = selectedProcedures.join(',');
  useEffect(() => {
    setPreferredStartTime('');
  }, [dateParam, procedureKey]);

  const toggleProcedure = (id) => {
    const numId = Number(id);
    setSelectedProcedures((prev) =>
      prev.includes(numId) ? prev.filter((x) => x !== numId) : [...prev, numId]
    );
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!dateParam || !preferredStartTime) return;
    onSubmit({
      preferred_date: dateParam,
      preferred_start_time: preferredStartTime,
      procedure_ids: selectedProcedures,
      notes,
    });
  };

  return (
    <form className="card space-y-4" onSubmit={handleSubmit}>
      <div>
        <p className="patient-dashboard__kicker">New request</p>
        <h3 className="text-lg font-semibold text-clinic-heading">Join waiting list</h3>
        <p className="patient-dashboard__lead">
          Choose a preferred date and start time. We will notify you when that time opens.
        </p>
      </div>

      <div>
        <p className="label mb-2">Procedures (optional)</p>
        <ProcedureSelector
          procedures={procedures}
          selected={selectedProcedures}
          onToggle={toggleProcedure}
        />
      </div>

      <div>
        <p className="label mb-2">Preferred date</p>
        <AppointmentCalendar
          selectedDate={selectedDate}
          onSelectDate={setSelectedDate}
          maxDate={lastOrdinaryBookableDate()}
        />
      </div>

      {selectedDate && (
        <div>
          <p className="label mb-2">Preferred start time</p>
          <p className="mb-2 text-sm text-clinic-subtle">
            Pick the start time you want. A time that is already booked can still be requested.
          </p>
          {timeQuery.isLoading ? (
            <p className="text-sm text-clinic-subtle">Loading start times…</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {timeChoices.map((slot) => {
                const selected = preferredStartTime === slot.start_time;
                return (
                  <button
                    key={slot.start_time}
                    type="button"
                    className={selected ? 'btn-primary btn-sm' : 'btn-outline btn-sm'}
                    onClick={() => setPreferredStartTime(slot.start_time)}
                  >
                    {formatTime(slot.start_time)}
                  </button>
                );
              })}
            </div>
          )}
          {preferredStartTime && (
            <p className="mt-2 text-sm font-medium text-clinic-heading">
              Preferred start time: {formatTime(preferredStartTime)}
            </p>
          )}
          {!timeQuery.isLoading && timeChoices.length === 0 && (
            <p className="mt-2 text-sm text-clinic-subtle">
              No start times fit on this date. Choose another date.
            </p>
          )}
        </div>
      )}

      <label className="label">
        Notes
        <textarea
          className="input"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Any preferences or symptoms..."
        />
      </label>

      <div className="flex gap-2">
        <button
          type="submit"
          className="btn-primary"
          disabled={loading || !dateParam || !preferredStartTime}
        >
          <ButtonPending pending={loading} pendingLabel="Joining…">
            Join waiting list
          </ButtonPending>
        </button>
        {onCancel && (
          <button type="button" className="btn-ghost" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
