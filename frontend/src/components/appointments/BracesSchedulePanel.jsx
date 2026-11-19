import { useState } from 'react';
import { formatDate, formatPrice, formatTime, parseApiError } from '../../utils/formatters';
import { visibleBracesSkippedRows } from '../../utils/patientBooking';
import { defaultOpenBracesYear, groupBracesBookedByYear } from '../../utils/bracesSchedule';
import { useCreateAppointmentChangeRequest } from '../../hooks/useAppointments';
import BracesVisitRequestModal from './BracesVisitRequestModal';

function YearGroup({ year, rows, defaultOpen, interactive, onSelectVisit }) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="rounded-xl border border-clinic-100">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="text-sm font-semibold text-clinic-heading">{year}</span>
        <span className="text-xs text-clinic-subtle">
          {rows.length} {rows.length === 1 ? 'visit' : 'visits'} · {open ? 'Hide' : 'Show'}
        </span>
      </button>
      {open ? (
        <ul className="space-y-1 border-t border-clinic-100 px-2 py-2">
          {rows.map((row) => {
            const pending = row.pending_change_request;
            const label = `${formatDate(row.date)}${row.start_time ? ` · ${formatTime(row.start_time)}` : ''}`;
            if (!interactive || !row.appointment_id) {
              return (
                <li key={`${year}-${row.date}-${row.appointment_id || 'row'}`} className="px-1 py-1.5 text-sm text-clinic-body">
                  {label}
                  {pending ? (
                    <span className="mt-0.5 block text-xs text-amber-800">Waiting for the clinic</span>
                  ) : null}
                </li>
              );
            }
            if (pending) {
              return (
                <li key={`${year}-${row.appointment_id}`} className="rounded-lg bg-amber-50 px-2 py-2 text-sm text-clinic-body">
                  {label}
                  <span className="mt-0.5 block text-xs font-medium text-amber-900">
                    Waiting for the clinic
                    {pending.request_type === 'reschedule' ? ' · reschedule requested' : ' · cancel requested'}
                  </span>
                </li>
              );
            }
            return (
              <li key={`${year}-${row.appointment_id}`}>
                <button
                  type="button"
                  className="w-full rounded-lg px-2 py-2 text-left text-sm text-clinic-body hover:bg-clinic-50"
                  onClick={() => onSelectVisit(row)}
                >
                  {label}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

export default function BracesSchedulePanel({ plans, interactive = false }) {
  const [open, setOpen] = useState(false);
  const [selectedVisit, setSelectedVisit] = useState(null);
  const [requestError, setRequestError] = useState('');
  const createRequest = useCreateAppointmentChangeRequest();

  if (!plans?.length) return null;

  return (
    <section className="card mt-6 space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-section-title">Braces history</h2>
          <p className="text-body text-clinic-subtle">
            Monthly visits reserved from the first booking through three years.
          </p>
        </div>
        <button
          type="button"
          className="btn-ghost btn-sm shrink-0"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
        >
          {open ? 'Hide' : 'Show'}
        </button>
      </div>
      {!open ? (
        <p className="text-sm text-clinic-subtle">
          Monthly braces visits stay here. Open this list when you need the full schedule.
        </p>
      ) : null}
      {open &&
        plans.map((plan) => {
          const skipped = visibleBracesSkippedRows(plan.skipped);
          const yearGroups = groupBracesBookedByYear(plan.booked);
          const openYear = defaultOpenBracesYear(yearGroups.map((group) => group.year));
          return (
            <div key={plan.id} className="space-y-3">
              <p className="text-sm text-clinic-body">
                Orthodontics price <strong>{formatPrice(plan.orthodontics_price)}</strong>
                {' · '}
                Initial payment <strong>{formatPrice(plan.initial_payment)}</strong>
              </p>
              <div>
                <h3 className="text-sm font-semibold text-clinic-heading">
                  Booked ({plan.booked?.length || 0})
                </h3>
                {yearGroups.length ? (
                  <div className="mt-2 flex flex-col gap-2">
                    {yearGroups.map((group) => (
                      <YearGroup
                        key={`${plan.id}-${group.year}`}
                        year={group.year}
                        rows={group.rows}
                        defaultOpen={group.year === openYear}
                        interactive={interactive}
                        onSelectVisit={setSelectedVisit}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="mt-1 text-sm text-clinic-subtle">No booked visits.</p>
                )}
              </div>
              <div>
                <h3 className="text-sm font-semibold text-clinic-heading">
                  Skipped ({skipped.length})
                </h3>
                {skipped.length ? (
                  <ul className="mt-1 space-y-1 text-sm text-clinic-body">
                    {skipped.map((row) => (
                      <li key={`${plan.id}-skipped-${row.date || row.reason}`}>
                        {row.date ? `${formatDate(row.date)} — ` : ''}
                        {row.reason}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-sm text-clinic-subtle">No months skipped.</p>
                )}
              </div>
            </div>
          );
        })}

      {interactive ? (
        <BracesVisitRequestModal
          open={Boolean(selectedVisit)}
          visit={selectedVisit}
          onClose={() => {
            if (!createRequest.isPending) {
              setSelectedVisit(null);
              setRequestError('');
            }
          }}
          submitting={createRequest.isPending}
          error={requestError}
          onSubmit={async (payload) => {
            if (!selectedVisit?.appointment_id) return;
            setRequestError('');
            try {
              await createRequest.mutateAsync({
                id: selectedVisit.appointment_id,
                data: payload,
              });
              setSelectedVisit(null);
            } catch (err) {
              setRequestError(parseApiError(err));
            }
          }}
        />
      ) : null}
    </section>
  );
}
