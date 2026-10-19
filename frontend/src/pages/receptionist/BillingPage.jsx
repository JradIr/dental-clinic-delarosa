import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import DataTable from '../../components/common/DataTable';
import StaffBillingCard from '../../components/staff/StaffBillingCard';
import ErrorMessage from '../../components/common/ErrorMessage';
import PageHeader from '../../components/common/PageHeader';
import AlertBanner from '../../components/common/AlertBanner';
import QueryState from '../../components/common/QueryState';
import Pagination from '../../components/common/Pagination';
import { useStaffBilling, useCreateStaffBilling, useUpdateStaffBilling } from '../../hooks/useStaffBilling';
import PatientSearchResults from '../../components/staff/PatientSearchResults';
import { useListPage, useResetPageOnChange, usePaginatedData } from '../../hooks/usePaginatedList';
import { PAYMENT_METHODS, PAYMENT_STATUS_FILTERS } from '../../utils/constants';
import { formatDate, formatPrice, parseApiError } from '../../utils/formatters';
import { findListRow } from '../../utils/queryRefresh';
import { getPaymentStatusLabel, getStatusBadgeClass, isVoidedReservationBill } from '../../utils/appointmentStatus';
import { decimalInputProps, sanitizeDecimalInput } from '../../utils/numericInput';
import { ButtonPending } from '../../components/common/LoadingSpinner';
import BillingReceiptModal from '../../components/billing/BillingReceiptModal';
import ReceiptButton from '../../components/billing/ReceiptButton';

const PAYMENT_STATUSES = ['unpaid', 'partial', 'paid'];

export default function BillingPage() {
  const [searchParams] = useSearchParams();
  const initialPatientId = searchParams.get('patient_id') || '';
  const initialPaymentStatus = searchParams.get('payment_status') || '';

  const [paymentStatus, setPaymentStatus] = useState(initialPaymentStatus);
  const [patientId, setPatientId] = useState(initialPatientId);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [receiptRecord, setReceiptRecord] = useState(null);
  const [form, setForm] = useState({
    patient_id: '',
    description: '',
    total_amount: '',
    amount_paid: '0',
    payment_method: 'cash',
  });

  const { page, setPage } = useListPage();
  useResetPageOnChange(page, setPage, paymentStatus, patientId, search);

  useEffect(() => {
    setPaymentStatus(searchParams.get('payment_status') || '');
    setPatientId(searchParams.get('patient_id') || '');
  }, [searchParams]);

  const params = {
    page,
    ...(paymentStatus ? { payment_status: paymentStatus } : {}),
    ...(patientId ? { patient_id: patientId } : {}),
    ...(search.trim() ? { search: search.trim() } : {}),
  };

  const billing = useStaffBilling(params);
  const { results: rows, totalPages } = usePaginatedData(billing.data);
  const createMutation = useCreateStaffBilling();
  const updateMutation = useUpdateStaffBilling();
  const totalOutstanding = rows.reduce((sum, r) => sum + Number(r.balance), 0);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await createMutation.mutateAsync({
        patient_id: Number(form.patient_id),
        description: form.description,
        total_amount: form.total_amount,
        amount_paid: form.amount_paid || '0',
        payment_method: form.payment_method,
      });
      setMessage('Billing record created.');
      setShowForm(false);
      setForm({ patient_id: '', description: '', total_amount: '', amount_paid: '0', payment_method: 'cash' });
    } catch (err) {
      setError(parseApiError(err));
    }
  };

  const handlePaymentUpdate = async (id, field, value) => {
    setError('');
    try {
      const { data } = await updateMutation.mutateAsync({ id, data: { [field]: value } });
      if (field === 'payment_status' && data?.payment_status !== value) {
        setError(
          `Payment stayed ${getPaymentStatusLabel(data?.payment_status)}. It was not changed to ${getPaymentStatusLabel(value)}.`,
        );
        await billing.refetch();
        return;
      }
      const refreshed = await billing.refetch();
      const row = findListRow(refreshed.data, id);
      if (field === 'payment_status' && row && row.payment_status !== value) {
        setError(`Payment stayed ${getPaymentStatusLabel(row.payment_status)}.`);
        return;
      }
      if (field === 'amount_paid' && row && Number(row.amount_paid) !== Number(value)) {
        setError('The paid amount on screen does not match the server.');
        return;
      }
      setMessage('Billing record updated.');
    } catch (err) {
      setError(parseApiError(err));
      await billing.refetch();
    }
  };

  const columns = [
    {
      key: 'patient',
      label: 'Patient',
      render: (row) => row.patient?.full_name || row.patient?.email || '—',
    },
    {
      key: 'date',
      label: 'Date',
      render: (row) =>
        row.appointment_date
          ? formatDate(row.appointment_date)
          : formatDate(row.created_at?.slice(0, 10)),
    },
    { key: 'description', label: 'Description' },
    {
      key: 'payment_method',
      label: 'Method',
      render: (row) => (
        <select
          className="input w-auto py-1 text-xs"
          value={row.payment_method || ''}
          onChange={(e) => handlePaymentUpdate(row.id, 'payment_method', e.target.value)}
        >
          {PAYMENT_METHODS.map((m) => (
            <option key={m.value || 'unset'} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
      ),
    },
    {
      key: 'total',
      label: 'Total',
      render: (row) => formatPrice(row.total_amount),
    },
    {
      key: 'paid',
      label: 'Paid',
      render: (row) => (
        <input
          className="input w-24 py-1 text-xs"
          {...decimalInputProps()}
          defaultValue={row.amount_paid}
          onChange={(e) => {
            e.target.value = sanitizeDecimalInput(e.target.value);
          }}
          onBlur={(e) => {
            const val = e.target.value;
            if (val !== String(row.amount_paid)) {
              handlePaymentUpdate(row.id, 'amount_paid', val);
            }
          }}
        />
      ),
    },
    {
      key: 'balance',
      label: 'Balance',
      render: (row) => formatPrice(row.balance),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) =>
        isVoidedReservationBill(row) ? (
          <span className={`badge ${getStatusBadgeClass('void')}`}>
            {getPaymentStatusLabel('void')}
          </span>
        ) : (
          <select
            className="input w-auto py-1 text-xs"
            value={row.payment_status}
            onChange={(e) => handlePaymentUpdate(row.id, 'payment_status', e.target.value)}
          >
            {PAYMENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {getPaymentStatusLabel(s)}
              </option>
            ))}
          </select>
        ),
    },
    {
      key: 'receipt',
      label: '',
      render: (row) => <ReceiptButton record={row} onClick={setReceiptRecord} />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Billing Desk"
        subtitle="Manage patient billing and payments"
        actions={
          <button type="button" className="btn-primary btn-sm" onClick={() => setShowForm((v) => !v)}>
            {showForm ? 'Close form' : '+ New record'}
          </button>
        }
      />

      {message && <AlertBanner message={message} onDismiss={() => setMessage('')} />}
      <ErrorMessage message={error} />

      <div className="patient-hero">
        <p className="text-sm text-clinic-subtle">Outstanding balance (filtered)</p>
        <p className="text-3xl font-bold">{formatPrice(totalOutstanding)}</p>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="card grid gap-4 sm:grid-cols-2">
          <h2 className="sm:col-span-2 text-lg font-semibold text-clinic-heading">New billing record</h2>
          <div className="sm:col-span-2">
            <PatientSearchResults
              selectedId={form.patient_id}
              required
              onSelect={(patient) => setForm((f) => ({ ...f, patient_id: String(patient.id) }))}
            />
          </div>
          <label className="label">
            Description
            <input
              className="input"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              required
            />
          </label>
          <label className="label">
            Total amount
            <input
              className="input"
              {...decimalInputProps()}
              value={form.total_amount}
              onChange={(e) => setForm((f) => ({
                ...f,
                total_amount: sanitizeDecimalInput(e.target.value),
              }))}
              required
            />
          </label>
          <label className="label">
            Amount paid
            <input
              className="input"
              {...decimalInputProps()}
              value={form.amount_paid}
              onChange={(e) => setForm((f) => ({
                ...f,
                amount_paid: sanitizeDecimalInput(e.target.value),
              }))}
            />
          </label>
          <label className="label">
            Payment method
            <select
              className="input"
              value={form.payment_method}
              onChange={(e) => setForm((f) => ({ ...f, payment_method: e.target.value }))}
            >
              {PAYMENT_METHODS.filter((m) => m.value).map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
          <div className="sm:col-span-2">
            <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
              <ButtonPending pending={createMutation.isPending} pendingLabel="Creating…">
                Create record
              </ButtonPending>
            </button>
          </div>
        </form>
      )}

      <div className="card grid gap-4 sm:grid-cols-2">
        <label className="label">
          Payment status
          <select
            className="input"
            value={paymentStatus}
            onChange={(e) => setPaymentStatus(e.target.value)}
          >
            {PAYMENT_STATUS_FILTERS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
        <label className="label">
          Search patient
          <input
            type="search"
            className="input"
            placeholder="Name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </div>

      <QueryState
        isLoading={billing.isLoading}
        isFetching={billing.isFetching}
        isError={billing.isError}
        error={billing.error}
        onRetry={() => billing.refetch()}
      >
        <DataTable
          columns={columns}
          rows={rows}
          emptyMessage="No billing records found."
          renderMobileCard={(row) => (
            <StaffBillingCard
              record={row}
              onPaymentUpdate={handlePaymentUpdate}
              updating={updateMutation.isPending}
              onPrintReceipt={setReceiptRecord}
            />
          )}
        />
        <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
      </QueryState>

      <BillingReceiptModal
        open={Boolean(receiptRecord)}
        record={receiptRecord}
        onClose={() => setReceiptRecord(null)}
      />
    </div>
  );
}
