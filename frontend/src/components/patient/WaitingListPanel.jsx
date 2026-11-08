import { formatDate, formatTime } from '../../utils/formatters';

export default function WaitingListPanel({ entries, onLeave, leavingId }) {
  return (
    <section className="card">
      <p className="patient-dashboard__kicker">Your queue</p>
      <h2 className="mb-4 text-lg font-semibold text-clinic-heading">Your entries</h2>
      {entries.length === 0 ? (
        <div className="dashboard-empty">
          <p className="dashboard-empty__title">You are not on the waiting list</p>
          <p className="dashboard-empty__text">
            Join when a preferred date is full and we will notify you if a slot opens.
          </p>
        </div>
      ) : (
        <ul className="patient-record-list">
          {entries.map((entry) => (
            <li
              key={entry.id}
              className="flex items-start justify-between gap-3 py-1 text-sm"
            >
              <div>
                <p className="font-medium text-clinic-heading">
                  {entry.preferred_date ? formatDate(entry.preferred_date) : '—'}
                  {' · '}
                  {entry.preferred_start_time
                    ? formatTime(entry.preferred_start_time)
                    : '—'}
                </p>
                <p className="mt-0.5 text-clinic-subtle">
                  Joined {new Date(entry.created_at).toLocaleDateString()}
                </p>
                {(entry.is_suggested || entry.suggested_for_date) && (
                  <p className="mt-1 text-xs font-medium text-clinic-700">
                    You may be contacted for an open slot
                    {entry.suggested_for_date
                      ? ` on ${formatDate(entry.suggested_for_date)}`
                      : ''}
                  </p>
                )}
              </div>
              <button
                type="button"
                className="btn-ghost btn-sm text-red-600"
                onClick={() => onLeave(entry.id)}
                disabled={leavingId === entry.id}
              >
                Leave
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
