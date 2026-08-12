import { useState } from 'react';
import DataTable from '../../components/common/DataTable';
import ErrorMessage from '../../components/common/ErrorMessage';
import PageHeader from '../../components/common/PageHeader';
import AlertBanner from '../../components/common/AlertBanner';
import QueryState from '../../components/common/QueryState';
import {
  useApprovePaymentSubmission,
  useRejectPaymentSubmission,
  useStaffPaymentSubmissions,
} from '../../hooks/usePayments';
import PaymentSubmissionCard from '../../components/payments/PaymentSubmissionCard';
import { formatDateTime, formatPrice, parseApiError } from '../../utils/formatters';

const STATUS_FILTERS = [
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: '', label: 'All' },
];

export default function PaymentVerificationsPage() {
  const [status, setStatus] = useState('pending');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(null);

  const submissions = useStaffPaymentSubmissions(status ? { status } : {});
  const approve = useApprovePaymentSubmission();
  const reject = useRejectPaymentSubmission();

  const handleApprove = async (id) => {
    if (!window.confirm('Approve this payment? Verify the amount and reference in GCash first.')) {
      return;
    }
    setError('');
    try {
      await approve.mutateAsync(id);
      setMessage('Payment approved.');
      setPreview(null);
    } catch (err) {
      setError(parseApiError(err));
    }
  };

  const handleReject = async (id) => {
    const reason = window.prompt('Reason for rejection (shown to patient):') || '';
    if (!reason.trim()) return;
    setError('');
    try {
      await reject.mutateAsync({ id, rejection_reason: reason.trim() });
      setMessage('Payment rejected.');
      setPreview(null);
    } catch (err) {
      setError(parseApiError(err));
    }
  };

  const rows = submissions.data || [];

  const columns = [
    {
      key: 'date',
      label: 'Submitted',
      render: (row) => formatDateTime(row.created_at),
    },
    {
      key: 'patient',
      label: 'Patient',
      render: (row) => row.patient?.full_name || row.patient?.email,
    },
    {
      key: 'amount',
      label: 'Amount',
      render: (row) => formatPrice(row.amount),
    },
    {
      key: 'reference',
      label: 'GCash Ref No.',
      render: (row) => (
        <span className="inline-block rounded-md bg-slate-100 px-2 py-1 font-mono text-sm font-semibold tracking-wide text-clinic-heading">
          {row.reference_number}
        </span>
      ),
    },
    {
      key: 'bill',
      label: 'Bill no.',
      render: (row) => (
        <span className="font-mono text-xs text-clinic-muted">{row.payment_reference}</span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <span
          className={`badge ${
            row.status === 'approved'
              ? 'bg-emerald-100 text-emerald-800'
              : row.status === 'rejected'
                ? 'bg-red-100 text-red-800'
                : 'bg-amber-100 text-amber-800'
          }`}
        >
          {row.status}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-outline btn-sm" onClick={() => setPreview(row)}>
            View proof
          </button>
          {row.status === 'pending' && (
            <>
              <button
                type="button"
                className="btn-primary btn-sm"
                onClick={() => handleApprove(row.id)}
                disabled={approve.isPending}
              >
                Approve
              </button>
              <button
                type="button"
                className="btn-outline btn-sm border-red-300 text-red-700"
                onClick={() => handleReject(row.id)}
                disabled={reject.isPending}
              >
                Reject
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payment Verifications"
        subtitle="Review patient GCash payment proofs"
      />

      {message && <AlertBanner message={message} onDismiss={() => setMessage('')} />}
      <ErrorMessage message={error} />

      <div className="card flex flex-wrap gap-2">
        {STATUS_FILTERS.map((opt) => (
          <button
            key={opt.value || 'all'}
            type="button"
            className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
              status === opt.value ? 'portal-nav-active' : 'bg-white text-clinic-body'
            }`}
            onClick={() => setStatus(opt.value)}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <QueryState
        isLoading={submissions.isLoading}
        isError={submissions.isError}
        error={submissions.error}
        onRetry={() => submissions.refetch()}
      >
        <DataTable
          columns={columns}
          rows={rows}
          emptyMessage="No payment submissions match this filter."
          renderMobileCard={(row) => (
            <PaymentSubmissionCard
              submission={row}
              onViewProof={setPreview}
              onApprove={handleApprove}
              onReject={handleReject}
              approvePending={approve.isPending}
              rejectPending={reject.isPending}
            />
          )}
        />
      </QueryState>

      {preview && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <button
            type="button"
            className="absolute inset-0 bg-black/50"
            onClick={() => setPreview(null)}
            aria-label="Close"
          />
          <div className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-clinic-heading">Payment proof</h3>
            <p className="mt-1 text-sm text-clinic-body">
              {preview.patient?.full_name} · {formatPrice(preview.amount)}
            </p>
            <div className="mt-3 rounded-xl border border-clinic-100 bg-clinic-50 px-3 py-3">
              <p className="text-caption font-medium uppercase text-clinic-muted">
                GCash Ref No. (from receipt)
              </p>
              <p className="mt-1 break-all font-mono text-xl font-bold tracking-wide text-clinic-heading">
                {preview.reference_number}
              </p>
              {preview.payment_reference && (
                <p className="mt-2 text-xs text-clinic-muted">
                  Clinic bill no. {preview.payment_reference}
                </p>
              )}
            </div>
            {preview.proof_image_url && (
              <img
                src={preview.proof_image_url}
                alt="GCash proof"
                className="mt-4 max-h-96 w-full rounded-lg border object-contain"
              />
            )}
            {preview.status === 'pending' && (
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  className="btn-primary flex-1"
                  onClick={() => handleApprove(preview.id)}
                >
                  Approve
                </button>
                <button
                  type="button"
                  className="btn-outline flex-1 border-red-300 text-red-700"
                  onClick={() => handleReject(preview.id)}
                >
                  Reject
                </button>
              </div>
            )}
            <button type="button" className="btn-ghost mt-3 w-full" onClick={() => setPreview(null)}>
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
