import { useState } from 'react';
import DataTable from '../../components/common/DataTable';
import ErrorMessage from '../../components/common/ErrorMessage';
import PageHeader from '../../components/common/PageHeader';
import AlertBanner from '../../components/common/AlertBanner';
import QueryState from '../../components/common/QueryState';
import ApproveBracesModal from '../../components/staff/ApproveBracesModal';
import { BracesDownPaymentMobileCard } from '../../components/staff/ListMobileCards';
import {
  useDownPayments,
  useCreateDownPayment,
  useApproveDownPayment,
  useRejectDownPayment,
} from '../../hooks/useDownPayments';
import PatientSearchResults from '../../components/staff/PatientSearchResults';
import { decimalInputProps, sanitizeDecimalInput } from '../../utils/numericInput';
import { usePermission } from '../../hooks/usePermission';
import { formatDate, formatPrice, parseApiError } from '../../utils/formatters';

export default function BracesApprovalPage() {
  const [status, setStatus] = useState('pending');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [approveError, setApproveError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [approveTarget, setApproveTarget] = useState(null);
  const [form, setForm] = useState({ patient_id: '', amount: '', description: '' });
  const { can } = usePermission();

  const records = useDownPayments({ status: status || undefined });
  const create = useCreateDownPayment();
  const approve = useApproveDownPayment();
  const reject = useRejectDownPayment();

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await create.mutateAsync(form);
      setMessage('Down payment request submitted.');
      setShowForm(false);
      setForm({ patient_id: '', amount: '', description: '' });
    } catch (err) {
      setError(parseApiError(err));
    }
  };

  const handleApproveConfirm = async ({ payment_method }) => {
    if (!approveTarget) return;
    if (!payment_method) {
      setApproveError('Choose a payment method before approving.');
      return;
    }
    setApproveError('');
    const targetId = approveTarget.id;
    try {
      const result = await approve.mutateAsync({ id: targetId, payment_method });
      const approvedStatus = result?.data?.status;
      if (approvedStatus !== 'approved') {
        setApproveError('This request was not approved. It is still pending.');
        return;
      }
      const refreshed = await records.refetch();
      const stillPending = (refreshed.data || []).some(
        (row) => row.id === targetId && row.status === 'pending',
      );
      if (stillPending) {
        setApproveError('Approval did not leave the pending list. Try again.');
        return;
      }
      setApproveTarget(null);
      setMessage('Down payment approved. It is no longer pending.');
    } catch (err) {
      setApproveError(parseApiError(err));
    }
  };

  const handleReject = async (id) => {
    const reason = window.prompt('Rejection reason (optional):') ?? '';
    setError('');
    try {
      await reject.mutateAsync({ id, reason });
      setMessage('Down payment rejected.');
    } catch (err) {
      setError(parseApiError(err));
    }
  };

  const columns = [
    {
      key: 'patient',
      label: 'Patient',
      render: (r) => r.patient?.full_name || r.patient?.email,
    },
    { key: 'description', label: 'Description', render: (r) => r.description || '—' },
    { key: 'amount', label: 'Amount', render: (r) => formatPrice(r.amount) },
    { key: 'status', label: 'Status', render: (r) => r.status },
    {
      key: 'date',
      label: 'Submitted',
      render: (r) => formatDate(r.created_at?.slice(0, 10)),
    },
    ...(can('billing.approve')
      ? [
          {
            key: 'actions',
            label: 'Actions',
            render: (r) =>
              r.status === 'pending' ? (
                <div className="flex min-w-[14rem] flex-col gap-2">
                  <button
                    type="button"
                    className="btn-primary min-h-11 px-4 text-base"
                    onClick={() => {
                      setApproveError('');
                      setApproveTarget(r);
                    }}
                  >
                    Approve
                  </button>
                  <button type="button" className="btn-danger btn-sm" onClick={() => handleReject(r.id)}>
                    Reject
                  </button>
                </div>
              ) : null,
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Braces Down Payment Approvals"
        subtitle={
          can('billing.approve')
            ? 'Review and approve orthodontic down payment requests'
            : 'Submit braces down payment requests for dentist or admin approval'
        }
        actions={
          can('billing.create') ? (
            <button type="button" className="btn-primary btn-sm" onClick={() => setShowForm((v) => !v)}>
              {showForm ? 'Close' : '+ New request'}
            </button>
          ) : null
        }
      />

      {message && <AlertBanner message={message} onDismiss={() => setMessage('')} />}
      <ErrorMessage message={error} />

      {showForm && (
        <form onSubmit={handleCreate} className="card grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <PatientSearchResults
              selectedId={form.patient_id}
              required
              onSelect={(patient) => setForm((f) => ({ ...f, patient_id: String(patient.id) }))}
            />
          </div>
          <label className="label">
            Amount
            <input
              className="input"
              {...decimalInputProps()}
              value={form.amount}
              onChange={(e) => setForm((f) => ({
                ...f,
                amount: sanitizeDecimalInput(e.target.value),
              }))}
              required
            />
          </label>
          <label className="label sm:col-span-2">
            Description
            <input className="input" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
          </label>
          <button type="submit" className="btn-primary btn-sm sm:col-span-2">Submit request</button>
        </form>
      )}

      <div className="flex flex-wrap gap-2">
        {['pending', 'approved', 'rejected', ''].map((s) => (
          <button
            key={s || 'all'}
            type="button"
            className={`rounded-lg px-3 py-1.5 text-sm capitalize ${status === s ? 'bg-clinic-500 text-white' : 'clinical-muted-surface text-clinic-body'}`}
            onClick={() => setStatus(s)}
          >
            {s || 'all'}
          </button>
        ))}
      </div>

      <QueryState isLoading={records.isLoading} isFetching={records.isFetching} isError={records.isError} error={records.error} onRetry={() => records.refetch()}>
        <DataTable
          columns={columns}
          rows={records.data || []}
          emptyMessage="No down payment requests."
          renderMobileCard={(r) => (
            <BracesDownPaymentMobileCard
              record={r}
              canApprove={can('billing.approve')}
              onApprove={(record) => {
                setApproveError('');
                setApproveTarget(record);
              }}
              onReject={handleReject}
            />
          )}
        />
      </QueryState>

      <ApproveBracesModal
        open={Boolean(approveTarget)}
        record={approveTarget}
        onClose={() => {
          if (!approve.isPending) {
            setApproveTarget(null);
            setApproveError('');
          }
        }}
        onConfirm={handleApproveConfirm}
        submitting={approve.isPending}
        error={approveError}
      />
    </div>
  );
}
