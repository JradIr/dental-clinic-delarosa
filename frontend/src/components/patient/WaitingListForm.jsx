import { useEffect, useState } from 'react';
import AppointmentCalendar from './AppointmentCalendar';
import ProcedureSelector from './ProcedureSelector';
import { ButtonPending } from '../common/LoadingSpinner';
import { useCompatibleSlots } from '../../hooks/useAppointments';
import { toApiDate } from '../../utils/clinicDates';
import { formatTime } from '../../utils/formatters';

export default function WaitingListForm({ procedures = [], onSubmit, onCancel, loading }) {
  const [selectedProcedures, setSelectedProcedures] = useState([]);
  const [selectedDate, setSelectedDate] = useState(null);
  const [preferredStartTime, setPreferredStartTime] = useState('');
  const [notes, setNotes] = useState('');

  const dateParam = selectedDate ? toApiDate(selectedDate) : null;
  const slotsQuery = useCompatibleSlots(
    selectedProcedures,
    dateParam,
    null,
    Boolean(dateParam) && selectedProcedures.length > 0
  );
  const slots = slotsQuery.data?.slots || [];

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
    onSubmit({
      preferred_date: dateParam,
      preferred_start_time: preferredStartTime || null,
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
          Select procedures and an optional preferred date. We will notify you when a slot opens.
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
        <p className="label mb-2">Preferred date (optional)</p>
        <AppointmentCalendar selectedDate={selectedDate} onSelectDate={setSelectedDate} />
      </div>

      {selectedDate && selectedProcedures.length > 0 && (
        <div>
          <p className="label mb-2">Preferred time (optional)</p>
          <p className="mb-2 text-sm text-clinic-subtle">
            Open slots for this date. Pick one start time, or leave it blank for any time that day.
          </p>
          {slotsQuery.isLoading ? (
            <p className="text-sm text-clinic-subtle">Loading open slots…</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={preferredStartTime ? 'btn-outline btn-sm' : 'btn-primary btn-sm'}
                onClick={() => setPreferredStartTime('')}
              >
                Any time
              </button>
              {slots.map((slot) => {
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
          {!slotsQuery.isLoading && slots.length === 0 && (
            <p className="mt-2 text-sm text-clinic-subtle">
              No open slots on this date. You can still join for the day without a start time.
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
        <button type="submit" className="btn-primary" disabled={loading}>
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
