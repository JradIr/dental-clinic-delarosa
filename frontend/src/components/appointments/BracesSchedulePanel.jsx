import { useState } from 'react';
import { formatDate, formatPrice, formatTime } from '../../utils/formatters';
import { visibleBracesSkippedRows } from '../../utils/patientBooking';

export default function BracesSchedulePanel({ plans }) {
  const [open, setOpen] = useState(false);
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
      {open && plans.map((plan) => {
        const skipped = visibleBracesSkippedRows(plan.skipped);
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
            <ul className="mt-1 space-y-1 text-sm text-clinic-body">
              {(plan.booked || []).map((row) => (
                <li key={`${plan.id}-booked-${row.date}`}>
                  {formatDate(row.date)}
                  {row.start_time ? ` · ${formatTime(row.start_time)}` : ''}
                </li>
              ))}
            </ul>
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
    </section>
  );
}
