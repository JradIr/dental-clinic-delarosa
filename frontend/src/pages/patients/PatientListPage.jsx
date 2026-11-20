import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import DataTable from '../../components/common/DataTable';
import ErrorMessage from '../../components/common/ErrorMessage';
import PageHeader from '../../components/common/PageHeader';
import AlertBanner from '../../components/common/AlertBanner';
import QueryState from '../../components/common/QueryState';
import Pagination from '../../components/common/Pagination';
import {
  usePatients,
  useCreatePatient,
} from '../../hooks/usePatients';
import { useListPage, usePaginatedData } from '../../hooks/usePaginatedList';
import { usePermission } from '../../hooks/usePermission';
import { useStaffPaths } from '../../hooks/useStaffPaths';
import { parseApiError } from '../../utils/formatters';
import {
  isPersonNameField,
  passwordRequirementsError,
  personNameError,
  personNameInputProps,
  sanitizePersonNameInput,
} from '../../utils/namePassword';
import PasswordRules from '../../components/common/PasswordRules';
import Avatar from '../../components/common/Avatar';
import { ROLES } from '../../utils/constants';
import WalkInPatientForm from '../../components/staff/WalkInPatientForm';
import { PatientListMobileCard } from '../../components/staff/ListMobileCards';
import { formatPatientEmail, isWalkInAccount } from '../../utils/patientAccount';
import { normalizePhMobile, PH_MOBILE_HINT, PH_MOBILE_PLACEHOLDER, phMobileError } from '../../utils/phone';
import { phoneInputProps, sanitizePhoneInput } from '../../utils/numericInput';
import { ButtonPending } from '../../components/common/LoadingSpinner';

const PATIENT_SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'name_asc', label: 'Name A–Z' },
  { value: 'name_desc', label: 'Name Z–A' },
  { value: 'email_asc', label: 'Email A–Z' },
  { value: 'phone', label: 'Phone number' },
];

const PATIENT_STATUSES = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'all', label: 'All' },
];

const emptyForm = {
  email: '',
  first_name: '',
  last_name: '',
  phone: '',
  password: '',
  demo_account: false,
};

export default function PatientListPage() {
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [showForm, setShowForm] = useState(() => searchParams.get('register') === '1');
  const [showWalkInForm, setShowWalkInForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const { can } = usePermission();
  const { path } = useStaffPaths();
  const navigate = useNavigate();
  const [sort, setSort] = useState('newest');
  const [statusFilter, setStatusFilter] = useState('active');

  const { page, setPage } = useListPage();
  const searchTerm = search.trim() || undefined;
  const urlQuery = searchParams.get('q') || '';

  useEffect(() => {
    setSearch(urlQuery);
    setPage(1);
  }, [urlQuery, setPage]);

  useEffect(() => {
    if (searchParams.get('register') !== '1') return;
    setShowForm(true);
    setShowWalkInForm(false);
  }, [searchParams]);

  const patients = usePatients({
    search: searchTerm,
    page,
    sort,
    status: statusFilter,
  });

  useEffect(() => {
    const detail = String(patients.error?.response?.data?.detail || '').toLowerCase();
    if (patients.isError && page !== 1 && detail.includes('invalid page')) {
      setPage(1);
    }
  }, [patients.isError, patients.error, page, setPage]);

  const { results: rows, totalPages, count } = usePaginatedData(patients.data);
  const gatewayStatus = patients.error?.response?.status;
  const showClinicApiError =
    patients.isError &&
    (gatewayStatus === 500 ||
      gatewayStatus === 502 ||
      gatewayStatus === 503 ||
      gatewayStatus === 504);
  const createMutation = useCreatePatient();

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    const nameErr = personNameError(form.first_name) || personNameError(form.last_name);
    if (nameErr) {
      setError(nameErr);
      return;
    }
    const phoneErr = phMobileError(form.phone, { allowBlank: true });
    if (phoneErr) {
      setError(phoneErr);
      return;
    }
    if (form.demo_account) {
      const passwordErr = passwordRequirementsError(form.password);
      if (passwordErr) {
        setError(passwordErr);
        return;
      }
    }
    try {
      const payload = {
        email: form.email,
        first_name: form.first_name,
        last_name: form.last_name,
        phone: form.phone.trim() ? normalizePhMobile(form.phone) : '',
      };
      if (form.demo_account) {
        payload.demo_account = true;
        payload.password = form.password;
      }
      await createMutation.mutateAsync(payload);
      setMessage(
        form.demo_account
          ? `Demo patient registered. They can log in now with ${form.email.trim()}.`
          : `Patient registered. A link to set their password was sent to ${form.email.trim()}.`,
      );
      setShowForm(false);
      setForm(emptyForm);
    } catch (err) {
      setError(parseApiError(err));
    }
  };

  const openPatient = (row) => {
    navigate(path(`/patients/${row.id}`));
  };

  const columns = [
    {
      key: 'name',
      label: 'Name',
      render: (row) => (
        <div className="flex items-center gap-3">
          <Avatar
            user={{
              ...row,
              role_slugs: row.role_slugs?.length ? row.role_slugs : [ROLES.USER],
            }}
            size="sm"
          />
          <span>{row.full_name || `${row.first_name} ${row.last_name}`.trim() || '—'}</span>
          {isWalkInAccount(row) && (
            <span className="badge bg-amber-100 text-amber-800">Walk-in account</span>
          )}
        </div>
      ),
    },
    {
      key: 'email',
      label: 'Email',
      render: (row) => formatPatientEmail(row),
    },
    { key: 'phone', label: 'Phone', render: (row) => row.phone || '—' },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <span className={`badge ${row.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
          {row.is_active ? 'Active' : 'Inactive'}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Patients"
        subtitle="Search patient records"
        actions={
          can('patients.create') ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn-outline btn-sm"
                onClick={() => {
                  setShowWalkInForm((v) => !v);
                  setShowForm(false);
                }}
              >
                {showWalkInForm ? 'Close walk-in form' : '+ Walk-in patient'}
              </button>
              <button
                type="button"
                className="btn-primary btn-sm"
                onClick={() => {
                  setShowForm((v) => !v);
                  setShowWalkInForm(false);
                }}
              >
                {showForm ? 'Close form' : '+ Register patient'}
              </button>
            </div>
          ) : null
        }
      />

      {message && <AlertBanner message={message} onDismiss={() => setMessage('')} />}
      <ErrorMessage message={error} />

      {showWalkInForm && can('patients.create') && (
        <WalkInPatientForm
          onSuccess={() => {
            setMessage('Walk-in patient registered successfully.');
            setShowWalkInForm(false);
          }}
          onCancel={() => setShowWalkInForm(false)}
        />
      )}

      {showForm && can('patients.create') && (
        <form onSubmit={handleCreate} className="card grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-clinic-heading">Register new patient</h2>
              <p className="text-sm text-clinic-subtle">
                {form.demo_account
                  ? 'Demo account: no invite email. The tester can log in with the password you set.'
                  : 'No password needed. The patient gets an email and sets their own password from that link.'}
              </p>
            </div>
            <label className="flex max-w-xs cursor-pointer items-start gap-2 text-sm text-clinic-body">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={form.demo_account}
                onChange={(e) => setForm((f) => ({
                  ...f,
                  demo_account: e.target.checked,
                  password: e.target.checked ? f.password : '',
                }))}
              />
              <span>Demo account only — for testers. Skip the invite email and set a password now.</span>
            </label>
          </div>
          {['first_name', 'last_name', 'email', 'phone'].map((field) => (
            <label key={field} className="label capitalize">
              {field.replace('_', ' ')}
              <input
                className="input"
                type={field === 'email' ? 'email' : field === 'phone' ? undefined : 'text'}
                {...(field === 'phone' ? phoneInputProps() : {})}
                {...(isPersonNameField(field) ? personNameInputProps() : {})}
                placeholder={field === 'phone' ? PH_MOBILE_PLACEHOLDER : undefined}
                value={form[field]}
                onChange={(e) => setForm((f) => ({
                  ...f,
                  [field]: field === 'phone'
                    ? sanitizePhoneInput(e.target.value)
                    : isPersonNameField(field)
                      ? sanitizePersonNameInput(e.target.value)
                      : e.target.value,
                }))}
                onInput={isPersonNameField(field) ? (e) => setForm((f) => ({
                  ...f,
                  [field]: sanitizePersonNameInput(e.target.value),
                })) : undefined}
                required={field === 'email' || field === 'first_name'}
              />
              {(field === 'first_name' || field === 'last_name') && personNameError(form[field]) ? (
                <span className="mt-1 block text-xs text-red-600">{personNameError(form[field])}</span>
              ) : null}
              {field === 'phone' && (
                <span className="mt-1 block text-xs text-clinic-subtle">{PH_MOBILE_HINT}</span>
              )}
            </label>
          ))}
          {form.demo_account ? (
            <label className="label sm:col-span-2">
              Password
              <input
                className="input"
                type="password"
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                required
              />
              <PasswordRules password={form.password} />
            </label>
          ) : null}
          <div className="sm:col-span-2">
            <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
              <ButtonPending pending={createMutation.isPending} pendingLabel="Registering…">
                Register patient
              </ButtonPending>
            </button>
          </div>
        </form>
      )}

      <div className="card flex flex-wrap items-end gap-4">
        <label className="label min-w-[12rem] flex-1">
          Search
          <input
            type="search"
            className="input max-w-md"
            placeholder="Name, email, or phone..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <label className="label w-44">
          Sort
          <select
            className="input"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
          >
            {PATIENT_SORTS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
        <label className="label w-36">
          Status
          <select
            className="input"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            {PATIENT_STATUSES.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
        <p className="ml-auto pb-1 text-sm text-clinic-body">
          <span className="text-clinic-subtle">Total patients</span>{' '}
          <span className="font-semibold text-clinic-heading">
            {patients.data != null ? count : '—'}
          </span>
        </p>
      </div>

      <QueryState
        isLoading={patients.isLoading}
        isFetching={patients.isFetching}
        isError={showClinicApiError}
        error={patients.error}
        onRetry={() => patients.refetch()}
      >
        <DataTable
          columns={columns}
          rows={rows}
          emptyMessage="No patients found."
          onRowClick={openPatient}
          renderMobileCard={(row) => (
            <PatientListMobileCard patient={row} onOpen={openPatient} />
          )}
        />
        <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
      </QueryState>
    </div>
  );
}
