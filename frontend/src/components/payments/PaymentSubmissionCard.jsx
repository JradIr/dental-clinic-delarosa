import { formatDateTime, formatPrice } from '../../utils/formatters';
import PaymentAmountMismatchAlert from './PaymentAmountMismatchAlert';

export default function PaymentSubmissionCard({
  submission,
  onViewProof,
  onApprove,
  onReject,
  approvePending,
  rejectPending,
}) {
  const statusClass =
    submission.status === 'approved'
      ? 'bg-emerald-100 text-emerald-800'
      : submission.status === 'rejected'
        ? 'bg-red-100 text-red-800'
        : 'bg-amber-100 text-amber-800';

  return (
    <article className="rounded-xl border border-clinic-100 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-clinic-heading">
            {submission.patient?.full_name || submission.patient?.email}
          </p>
          <p className="text-caption mt-0.5">{formatDateTime(submission.created_at)}</p>
        </div>
        <span className={`badge shrink-0 ${statusClass}`}>{submission.status}</span>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
        <div>
          <dt className="text-caption text-clinic-muted">Amount</dt>
          <dd className="font-semibold text-clinic-heading">{formatPrice(submission.amount)}</dd>
        </div>
        <div>
          <dt className="text-caption text-clinic-muted">Bill</dt>
          <dd className="font-mono text-sm text-clinic-body">{submission.payment_reference}</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-caption text-clinic-muted">Reference number</dt>
          <dd className="break-all font-mono text-sm font-medium text-clinic-heading">
            {submission.reference_number}
          </dd>
        </div>
      </dl>

      <PaymentAmountMismatchAlert submission={submission} className="mt-3" />

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className="btn-outline btn-sm" onClick={() => onViewProof(submission)}>
          View proof
        </button>
        {submission.status === 'pending' && (
          <>
            <button
              type="button"
              className="btn-primary btn-sm"
              onClick={() => onApprove(submission.id)}
              disabled={approvePending}
            >
              Approve
            </button>
            <button
              type="button"
              className="btn-outline btn-sm border-red-300 text-red-700"
              onClick={onReject}
              disabled={rejectPending}
            >
              Reject
            </button>
          </>
        )}
      </div>
    </article>
  );
}
