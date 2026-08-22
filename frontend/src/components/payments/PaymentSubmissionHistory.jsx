import QueryState from '../common/QueryState';
import { usePatientPaymentSubmissions } from '../../hooks/usePayments';
import { formatDateTime, formatPrice } from '../../utils/formatters';

function submissionStatusClass(status) {
  if (status === 'approved') return 'bg-emerald-100 text-emerald-800';
  if (status === 'rejected') return 'bg-red-100 text-red-800';
  return 'bg-amber-100 text-amber-800';
}

function submissionStatusLabel(status) {
  if (status === 'approved') return 'Approved';
  if (status === 'rejected') return 'Rejected';
  return 'Pending review';
}

export default function PaymentSubmissionHistory() {
  const submissions = usePatientPaymentSubmissions();
  const rows = submissions.data || [];

  return (
    <section className="card space-y-4">
      <div>
        <p className="patient-dashboard__kicker">GCash</p>
        <h2 className="text-section-title text-clinic-heading">Payment attempts</h2>
        <p className="patient-dashboard__lead">
          Proofs you submitted for clinic verification.
        </p>
      </div>

      <QueryState
        isLoading={submissions.isLoading}
        isError={submissions.isError}
        error={submissions.error}
        isEmpty={rows.length === 0}
        emptyTitle="No payment proofs yet"
        emptyDescription="When you submit a GCash receipt, it will appear here."
        onRetry={() => submissions.refetch()}
      >
        <ul className="patient-record-list">
          {rows.map((row) => (
            <li key={row.id}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-sm font-semibold text-clinic-heading">
                    {row.payment_reference || `Bill #${row.billing_record}`}
                  </p>
                  <p className="text-caption mt-0.5 text-clinic-muted">
                    {formatDateTime(row.created_at)}
                  </p>
                </div>
                <span className={`badge shrink-0 ${submissionStatusClass(row.status)}`}>
                  {submissionStatusLabel(row.status)}
                </span>
              </div>
              <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-caption text-clinic-muted">Amount submitted</dt>
                  <dd className="font-medium text-clinic-heading">{formatPrice(row.amount)}</dd>
                </div>
                <div>
                  <dt className="text-caption text-clinic-muted">Reference</dt>
                  <dd className="break-all font-mono text-sm text-clinic-body">
                    {row.reference_number}
                  </dd>
                </div>
              </dl>
              {row.status === 'rejected' && row.rejection_reason && (
                <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                  <span className="font-medium">Clinic comment: </span>
                  {row.rejection_reason}
                </p>
              )}
              {row.status === 'pending' && (
                <p className="text-caption mt-2 text-amber-700">
                  Waiting for the clinic to verify your receipt.
                </p>
              )}
            </li>
          ))}
        </ul>
      </QueryState>
    </section>
  );
}
