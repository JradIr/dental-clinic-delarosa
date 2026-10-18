import { useEffect, useState } from 'react';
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
import PaymentAmountMismatchAlert from '../../components/payments/PaymentAmountMismatchAlert';
import { formatDateTime, formatPrice, parseApiError } from '../../utils/formatters';
import { ButtonPending } from '../../components/common/LoadingSpinner';

const STATUS_FILTERS = [
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: '', label: 'All' },
];

function statusBadgeClass(status) {
  if (status === 'approved') return 'bg-emerald-100 text-emerald-800';
  if (status === 'rejected') return 'bg-red-100 text-red-800';
  return 'bg-amber-100 text-amber-800';
}

export default function PaymentVerificationsPage() {
  const [status, setStatus] = useState('pending');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [modalError, setModalError] = useState('');

  const submissions = useStaffPaymentSubmissions(status ? { status } : {});
  const approve = useApprovePaymentSubmission();
  const reject = useRejectPaymentSubmission();
  const busy = approve.isPending || reject.isPending;

  const openPreview = (row, { rejectMode = false } = {}) => {
    setPreview(row);
    setRejectReason('');
    setShowRejectForm(rejectMode);
    setImageError(false);
    setError('');
    setModalError('');
  };

  const closePreview = () => {
    if (busy) return;
    setPreview(null);
    setShowRejectForm(false);
    setRejectReason('');
    setImageError(false);
    setModalError('');
  };

  useEffect(() => {
    if (!preview) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape' && !busy) closePreview();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [preview, busy]);

  const handleApprove = async (id) => {
    if (!window.confirm('Approve this payment? Verify the amount and reference on the receipt first.')) {
      return;
    }
    setError('');
    setModalError('');
    try {
      const result = await approve.mutateAsync(id);
      const saved = result?.data;
      if (saved?.status && saved.status !== 'approved') {
        setError('This payment was not approved.');
        await submissions.refetch();
        return;
      }
      const refreshed = await submissions.refetch();
      const stillPending = (refreshed.data || []).find(
        (item) => String(item.id) === String(id) && item.status === 'pending',
      );
      if (stillPending) {
        setError('This payment stayed pending.');
        return;
      }
      setMessage('Payment approved.');
      setPreview(null);
      setShowRejectForm(false);
    } catch (err) {
      const detail = parseApiError(err);
      setError(detail);
      setModalError(detail);
    }
  };

  const handleReject = async (id, reason) => {
    const text = (reason || '').trim();
    if (!text) {
      setModalError('Please enter a comment for the patient.');
      setShowRejectForm(true);
      if (!preview) {
        const row = (submissions.data || []).find((item) => item.id === id);
        if (row) openPreview(row, { rejectMode: true });
      }
      return;
    }
    setError('');
    setModalError('');
    try {
      const data = await reject.mutateAsync({ id, rejection_reason: text });
      if (data?.status && data.status !== 'rejected') {
        setError('This payment was not rejected.');
        await submissions.refetch();
        return;
      }
      const refreshed = await submissions.refetch();
      const stillPending = (refreshed.data || []).find(
        (item) => String(item.id) === String(id) && item.status === 'pending',
      );
      if (stillPending) {
        setError('This payment stayed pending.');
        return;
      }
      setMessage(
        data?.appointment_cancelled
          ? 'Payment rejected. The appointment was cancelled and the patient was notified.'
          : 'Payment rejected. The patient was notified.',
      );
      setPreview(null);
      setShowRejectForm(false);
      setRejectReason('');
    } catch (err) {
      const detail = parseApiError(err);
      setError(detail);
      setModalError(detail);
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
      render: (row) => (
        <div>
          <span>{formatPrice(row.amount)}</span>
          {row.amount_mismatch && (
            <p className="text-caption mt-0.5 font-medium text-amber-700">Mismatch</p>
          )}
        </div>
      ),
    },
    {
      key: 'reference',
      label: 'Reference',
      render: (row) => (
        <span className="font-mono text-sm font-medium text-clinic-heading">
          {row.reference_number}
        </span>
      ),
    },
    {
      key: 'bill',
      label: 'Bill',
      render: (row) => (
        <span className="font-mono text-sm text-clinic-body">{row.payment_reference}</span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <span className={`badge ${statusBadgeClass(row.status)}`}>{row.status}</span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-outline btn-sm" onClick={() => openPreview(row)}>
            View proof
          </button>
          {row.status === 'pending' && (
            <>
              <button
                type="button"
                className="btn-primary btn-sm"
                onClick={() => handleApprove(row.id)}
                disabled={busy}
              >
                Approve
              </button>
              <button
                type="button"
                className="btn-outline btn-sm border-red-300 text-red-700"
                onClick={() => openPreview(row, { rejectMode: true })}
                disabled={busy}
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
              onViewProof={() => openPreview(row)}
              onApprove={handleApprove}
              onReject={() => openPreview(row, { rejectMode: true })}
              approvePending={busy}
              rejectPending={busy}
            />
          )}
        />
      </QueryState>

      {preview && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <button
            type="button"
            className="absolute inset-0 bg-black/50"
            onClick={closePreview}
            aria-label="Close"
            disabled={busy}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="payment-proof-title"
            className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <h3 id="payment-proof-title" className="text-lg font-bold text-clinic-heading">
                Payment proof
              </h3>
              <span className={`badge shrink-0 ${statusBadgeClass(preview.status)}`}>
                {preview.status}
              </span>
            </div>
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-caption text-clinic-muted">Patient</dt>
                <dd className="font-medium text-clinic-heading">
                  {preview.patient?.full_name || preview.patient?.email || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-caption text-clinic-muted">Amount</dt>
                <dd className="font-medium text-clinic-heading">{formatPrice(preview.amount)}</dd>
              </div>
              <div>
                <dt className="text-caption text-clinic-muted">Reference number</dt>
                <dd className="font-mono text-base font-semibold text-clinic-heading">
                  {preview.reference_number || '—'}
                </dd>
              </div>
              {preview.payment_reference && (
                <div>
                  <dt className="text-caption text-clinic-muted">Bill number</dt>
                  <dd className="font-mono text-sm text-clinic-body">{preview.payment_reference}</dd>
                </div>
              )}
              {preview.status === 'rejected' && preview.rejection_reason && (
                <div>
                  <dt className="text-caption text-clinic-muted">Rejection reason</dt>
                  <dd className="text-sm text-red-800">{preview.rejection_reason}</dd>
                </div>
              )}
              {preview.ocr_amount != null && (
                <div>
                  <dt className="text-caption text-clinic-muted">Amount on receipt (OCR)</dt>
                  <dd className="font-medium text-clinic-heading">{formatPrice(preview.ocr_amount)}</dd>
                </div>
              )}
            </dl>
            <PaymentAmountMismatchAlert submission={preview} className="mt-4" />
            {preview.proof_image_url && !imageError ? (
              <img
                src={preview.proof_image_url}
                alt="GCash payment receipt"
                className="mt-4 max-h-96 w-full rounded-lg border object-contain bg-clinic-50"
                onError={() => setImageError(true)}
              />
            ) : (
              <p className="mt-4 rounded-lg border border-clinic-100 bg-clinic-50 px-3 py-3 text-sm text-clinic-muted">
                Proof image could not be displayed. Ask the patient to resubmit a clearer receipt.
              </p>
            )}
            {preview.status === 'pending' && (
              <div className="mt-4 space-y-3">
                <ErrorMessage message={modalError} />
                {showRejectForm && (
                  <label className="label">
                    Comment for the patient
                    <textarea
                      className="input min-h-[88px]"
                      value={rejectReason}
                      onChange={(e) => {
                        setRejectReason(e.target.value);
                        if (modalError) setModalError('');
                      }}
                      placeholder="Explain why the proof was rejected. This is sent to the patient."
                      disabled={busy}
                    />
                  </label>
                )}
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="btn-primary flex-1"
                    onClick={() => handleApprove(preview.id)}
                    disabled={busy}
                  >
                    <ButtonPending pending={approve.isPending} pendingLabel="Approving…">
                      Approve
                    </ButtonPending>
                  </button>
                  <button
                    type="button"
                    className="btn-outline flex-1 border-red-300 text-red-700"
                    onClick={() => handleReject(preview.id, rejectReason)}
                    disabled={busy}
                  >
                    <ButtonPending
                      pending={reject.isPending}
                      pendingLabel="Rejecting…"
                      tone="outline"
                    >
                      Reject
                    </ButtonPending>
                  </button>
                </div>
              </div>
            )}
            <button
              type="button"
              className="btn-ghost mt-3 w-full"
              onClick={closePreview}
              disabled={busy}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
