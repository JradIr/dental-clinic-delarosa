import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import DataTable from '../../components/common/DataTable';
import PatientDetailAppointmentCard from '../../components/staff/PatientDetailAppointmentCard';
import PatientDetailBillingCard from '../../components/staff/PatientDetailBillingCard';
import BillingReceiptModal from '../../components/billing/BillingReceiptModal';
import ReceiptButton from '../../components/billing/ReceiptButton';
import {
  TreatmentRecordCard,
  OrthodonticRecordCard,
  SurgicalRecordCard,
  PrescriptionRecordCard,
} from '../../components/staff/PatientDetailClinicalCard';
import ErrorMessage from '../../components/common/ErrorMessage';
import Avatar from '../../components/common/Avatar';
import PageHeader from '../../components/common/PageHeader';
import AlertBanner from '../../components/common/AlertBanner';
import QueryState from '../../components/common/QueryState';
import Pagination from '../../components/common/Pagination';
import { useDeletePatient, usePatient, useUpdatePatient } from '../../hooks/usePatients';
import {
  useCancelEntireBracesPlan,
  useStaffAppointments,
  useStaffBracesPlans,
} from '../../hooks/useStaffAppointments';
import BracesSchedulePanel from '../../components/appointments/BracesSchedulePanel';
import { useStaffBilling } from '../../hooks/useStaffBilling';
import {
  usePatientTreatments,
  usePatientOrthodontic,
  usePatientSurgical,
  usePatientPrescriptions,
  useCreateTreatment,
  useCreateOrthodontic,
  useCreateSurgical,
  useCreatePrescription,
  useUpdateTreatment,
  useUpdateOrthodontic,
  useUpdateSurgical,
  useUpdatePrescription,
  useDeleteTreatment,
  useDeleteOrthodontic,
  useDeleteSurgical,
  useDeletePrescription,
  useScheduleOrthodonticNext,
} from '../../hooks/useClinical';
import ClinicalChartPanel from '../../components/staff/ClinicalChartPanel';
import ClinicalRecordActions from '../../components/clinical/ClinicalRecordActions';
import TreatmentTimeline from '../../components/dentist/TreatmentTimeline';
import { usePaginatedData } from '../../hooks/usePaginatedList';
import { useStaffPaths } from '../../hooks/useStaffPaths';
import { usePermission } from '../../hooks/usePermission';
import {
  formatDate,
  formatDateTime,
  formatPrice,
  formatTime,
  parseApiError,
} from '../../utils/formatters';
import { getStatusBadgeClass, getStatusLabel, getBookingSourceLabel, getBookingSourceBadgeClass, staffBillingStatus } from '../../utils/appointmentStatus';
import { ROLES } from '../../utils/constants';
import { formatPatientEmail, isWalkInAccount } from '../../utils/patientAccount';
import {
  CIVIL_STATUS_OPTIONS,
  SEX_OPTIONS,
  birthDateError,
  formatCivilStatus,
  formatSex,
  minBirthIso,
  todayIso,
} from '../../utils/patientDemographics';
import {
  isPersonNameField,
  personNameError,
  personNameInputProps,
  sanitizePersonNameInput,
} from '../../utils/namePassword';
import { normalizePhMobile, PH_MOBILE_HINT, PH_MOBILE_PLACEHOLDER, phMobileError } from '../../utils/phone';
import {
  phoneInputProps,
  sanitizePhoneInput,
  sanitizeDecimalInput,
  sanitizeDigits,
  decimalInputProps,
  integerInputProps,
} from '../../utils/numericInput';
import { ButtonPending } from '../../components/common/LoadingSpinner';

const TABS = [
  { id: 'clinical_chart', label: 'Clinical chart' },
  { id: 'profile', label: 'Profile' },
  { id: 'appointments', label: 'Appointments' },
  { id: 'billing', label: 'Billing' },
  { id: 'treatments', label: 'Treatments' },
  { id: 'orthodontic', label: 'Orthodontic' },
  { id: 'surgical', label: 'Surgical' },
  { id: 'prescriptions', label: 'Prescriptions' },
  { id: 'timeline', label: 'Timeline' },
];

export default function AdminPatientDetailPage() {
  const { id } = useParams();
  const { path, basePath } = useStaffPaths();
  const { can } = usePermission();
  const [tab, setTab] = useState('clinical_chart');
  const [chartDirty, setChartDirty] = useState(false);
  const handleChartDirty = useCallback((dirty) => {
    setChartDirty(Boolean(dirty));
  }, []);
  const confirmLeaveChart = () => {
    if (!chartDirty) return true;
    return window.confirm(
      'You have unsaved dental record chart or periodontal screening changes. Leave without saving?',
    );
  };

  useEffect(() => {
    if (!chartDirty) return undefined;
    const warnBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warnBeforeUnload);
    return () => window.removeEventListener('beforeunload', warnBeforeUnload);
  }, [chartDirty]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [receiptRecord, setReceiptRecord] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [apptPage, setApptPage] = useState(1);
  const [billPage, setBillPage] = useState(1);

  const patient = usePatient(id);
  const updateMutation = useUpdatePatient();
  const deleteMutation = useDeletePatient();

  useEffect(() => {
    setApptPage(1);
    setBillPage(1);
  }, [id]);

  const appointments = useStaffAppointments(
    { patient_id: id, page: apptPage },
    { enabled: tab === 'appointments' && Boolean(id) }
  );
  const billing = useStaffBilling(
    { patient_id: id, page: tab === 'billing' ? billPage : 1 },
    { enabled: (tab === 'billing' || tab === 'clinical_chart') && Boolean(id) }
  );
  const treatments = usePatientTreatments(
    id,
    tab === 'treatments' || tab === 'timeline' || tab === 'clinical_chart'
  );
  const orthodontic = usePatientOrthodontic(id, tab === 'orthodontic' || tab === 'timeline');
  const bracesPlans = useStaffBracesPlans(id, tab === 'orthodontic');
  const cancelEntirePlan = useCancelEntireBracesPlan(id);
  const surgical = usePatientSurgical(id, tab === 'surgical' || tab === 'timeline');
  const prescriptions = usePatientPrescriptions(
    id,
    tab === 'prescriptions' || tab === 'timeline'
  );
  const createTreatment = useCreateTreatment(id);
  const createOrthodontic = useCreateOrthodontic(id);
  const createSurgical = useCreateSurgical(id);
  const createPrescription = useCreatePrescription(id);
  const updateTreatment = useUpdateTreatment(id);
  const updateOrthodontic = useUpdateOrthodontic(id);
  const updateSurgical = useUpdateSurgical(id);
  const updatePrescription = useUpdatePrescription(id);
  const deleteTreatment = useDeleteTreatment(id);
  const deleteOrthodontic = useDeleteOrthodontic(id);
  const deleteSurgical = useDeleteSurgical(id);
  const deletePrescription = useDeletePrescription(id);
  const scheduleOrthodonticNext = useScheduleOrthodonticNext(id);

  const p = patient.data;
  const { results: apptRows, totalPages: apptTotalPages } = usePaginatedData(appointments.data);
  const { results: billRows, totalPages: billTotalPages } = usePaginatedData(billing.data);

  const startEdit = () => {
    setEditForm({
      first_name: p.first_name || '',
      last_name: p.last_name || '',
      phone: p.phone || '',
      email: isWalkInAccount(p) ? '' : p.email || '',
      date_of_birth: p.date_of_birth || '',
      sex: p.sex || '',
      civil_status: p.civil_status || '',
      address: p.address || '',
      medical_history: p.medical_history || '',
      allergies: p.allergies || '',
      emergency_contact_name: p.emergency_contact_name || '',
      emergency_contact_phone: p.emergency_contact_phone || '',
    });
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setError('');
    const nameErr = personNameError(editForm.first_name) || personNameError(editForm.last_name);
    if (nameErr) {
      setError(nameErr);
      return;
    }
    const phoneErr = phMobileError(editForm.phone, { required: true });
    if (phoneErr) {
      setError(phoneErr);
      return;
    }
    const emergencyErr = phMobileError(editForm.emergency_contact_phone, { allowBlank: true });
    if (emergencyErr) {
      setError(emergencyErr);
      return;
    }
    const dobErr = birthDateError(editForm.date_of_birth);
    if (dobErr) {
      setError(dobErr);
      return;
    }
    try {
      const payload = {
        ...editForm,
        phone: normalizePhMobile(editForm.phone),
        emergency_contact_phone: editForm.emergency_contact_phone?.trim()
          ? normalizePhMobile(editForm.emergency_contact_phone)
          : '',
        date_of_birth: editForm.date_of_birth || null,
      };
      if (!isWalkInAccount(p) || !editForm.email?.trim()) {
        delete payload.email;
      }
      await updateMutation.mutateAsync({ id, data: payload });
      setMessage('Patient profile updated.');
      setEditForm(null);
    } catch (err) {
      setError(parseApiError(err));
    }
  };

  const handleDeactivate = async () => {
    if (!p) return;
    if (!window.confirm('Deactivate this patient account?')) return;
    setError('');
    try {
      await deleteMutation.mutateAsync(id);
      setMessage('Patient deactivated.');
      await patient.refetch();
    } catch (err) {
      setError(parseApiError(err));
    }
  };

  const appointmentColumns = [
    { key: 'date', label: 'Date', render: (r) => formatDate(r.appointment_date) },
    {
      key: 'time',
      label: 'Time',
      render: (r) => `${formatTime(r.start_time)} – ${formatTime(r.end_time)}`,
    },
    {
      key: 'procedures',
      label: 'Procedures',
      render: (r) => (r.procedures || []).map((x) => x.name).join(', ') || '—',
    },
    { key: 'amount', label: 'Amount', render: (r) => formatPrice(r.total_amount) },
    {
      key: 'status',
      label: 'Status',
      render: (r) => (
        <span className={`badge ${getStatusBadgeClass(r.status)}`}>{getStatusLabel(r.status)}</span>
      ),
    },
    {
      key: 'source',
      label: 'Source',
      render: (r) =>
        r.booking_source && r.booking_source !== 'online' ? (
          <span className={`badge ${getBookingSourceBadgeClass(r.booking_source)}`}>
            {getBookingSourceLabel(r.booking_source)}
          </span>
        ) : (
          '—'
        ),
    },
    {
      key: 'fee',
      label: 'Cancel fee',
      render: (r) => (r.cancellation_fee ? formatPrice(r.cancellation_fee) : '—'),
    },
  ];

  const billingColumns = [
    { key: 'description', label: 'Description' },
    {
      key: 'date',
      label: 'Date',
      render: (r) =>
        r.appointment_date
          ? formatDate(r.appointment_date)
          : formatDate(r.created_at?.slice(0, 10)),
    },
    { key: 'total', label: 'Total', render: (r) => formatPrice(r.total_amount) },
    { key: 'paid', label: 'Paid', render: (r) => formatPrice(r.amount_paid) },
    { key: 'balance', label: 'Balance', render: (r) => formatPrice(r.balance) },
    {
      key: 'status',
      label: 'Status',
      render: (r) => {
        const status = staffBillingStatus(r);
        return <span className={`badge ${status.badgeClass}`}>{status.label}</span>;
      },
    },
    {
      key: 'receipt',
      label: '',
      render: (r) => <ReceiptButton record={r} onClick={setReceiptRecord} />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={p ? p.full_name || `${p.first_name} ${p.last_name}`.trim() || p.email : 'Patient record'}
        subtitle={p ? formatPatientEmail(p) : ''}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {can('patients.delete') && p?.is_active ? (
              <button
                type="button"
                className="btn-danger btn-sm"
                onClick={handleDeactivate}
                disabled={deleteMutation.isPending}
              >
                <ButtonPending pending={deleteMutation.isPending} pendingLabel="Deactivating…" tone="danger">
                  Deactivate
                </ButtonPending>
              </button>
            ) : null}
            <Link
              to={path('/patients')}
              className="btn-outline btn-sm"
              onClick={(event) => {
                if (!confirmLeaveChart()) event.preventDefault();
              }}
            >
              ← Back to patients
            </Link>
          </div>
        }
      />

      {message && <AlertBanner message={message} onDismiss={() => setMessage('')} />}
      <ErrorMessage message={error} />

      <QueryState
        isLoading={patient.isLoading}
        isError={patient.isError}
        error={patient.error}
        onRetry={() => patient.refetch()}
      >
        <div className="-mx-4 overflow-x-auto border-b border-slate-200 px-4 md:mx-0 md:px-0 [scrollbar-width:thin]">
          <div className="flex w-max min-w-full gap-1 sm:gap-2">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`shrink-0 border-b-2 px-3 py-2 text-sm font-medium sm:px-4 ${
                  tab === t.id
                    ? 'border-clinic-500 text-clinic-700'
                    : 'border-transparent text-clinic-subtle hover:text-clinic-body'
                }`}
                onClick={() => {
                  if (t.id !== tab && !confirmLeaveChart()) return;
                  setTab(t.id);
                }}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {tab === 'clinical_chart' && p && (
          <ClinicalChartPanel
            patient={p}
            patientId={id}
            treatments={treatments}
            billingRows={billRows}
            canViewTreatments={can('treatments.view')}
            canCreateTreatment={can('treatments.create')}
            canUpdateTreatment={can('treatments.update')}
            canDeleteTreatment={can('treatments.delete')}
            canEditChart={can('treatments.update')}
            createTreatment={createTreatment}
            updateTreatment={updateTreatment}
            deleteTreatment={deleteTreatment}
            onMessage={setMessage}
            onError={(err) => setError(parseApiError(err))}
            onChartDirty={handleChartDirty}
          />
        )}

        {tab === 'profile' && p && (
          <div className="card space-y-4">
            {!editForm ? (
              <>
                <div className="flex items-center gap-4 border-b border-slate-100 pb-4">
                  <Avatar
                    user={{
                      ...p,
                      role_slugs: p.role_slugs?.length ? p.role_slugs : [ROLES.USER],
                    }}
                    size="lg"
                  />
                  <div>
                    <p className="font-semibold text-clinic-heading">
                      {p.full_name || `${p.first_name} ${p.last_name}`.trim()}
                    </p>
                    <p className="text-sm text-clinic-subtle">{formatPatientEmail(p)}</p>
                    {isWalkInAccount(p) && (
                      <span className="badge mt-1 bg-amber-100 text-amber-800">Walk-in account</span>
                    )}
                  </div>
                </div>
                <dl className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-medium uppercase text-clinic-muted">Email</dt>
                    <dd className="text-clinic-heading">{formatPatientEmail(p)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium uppercase text-clinic-muted">Phone</dt>
                    <dd className="text-clinic-heading">{p.phone || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium uppercase text-clinic-muted">Date of birth</dt>
                    <dd className="text-clinic-heading">
                      {p.date_of_birth ? formatDate(p.date_of_birth) : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium uppercase text-clinic-muted">Age</dt>
                    <dd className="text-clinic-heading">{p.age != null ? `${p.age} years` : '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium uppercase text-clinic-muted">Sex</dt>
                    <dd className="text-clinic-heading">{formatSex(p.sex)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium uppercase text-clinic-muted">Civil status</dt>
                    <dd className="text-clinic-heading">{formatCivilStatus(p.civil_status)}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs font-medium uppercase text-clinic-muted">Address</dt>
                    <dd className="whitespace-pre-wrap text-clinic-heading">{p.address || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium uppercase text-clinic-muted">Status</dt>
                    <dd>
                      <span
                        className={`badge ${p.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}
                      >
                        {p.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium uppercase text-clinic-muted">Registered</dt>
                    <dd className="text-clinic-heading">{formatDate(p.created_at?.slice(0, 10))}</dd>
                  </div>
                </dl>
                <div className="border-t border-slate-100 pt-4">
                  <h4 className="mb-3 text-sm font-semibold text-clinic-heading">Medical history</h4>
                  <dl className="grid gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <dt className="text-xs font-medium uppercase text-clinic-muted">Medical history</dt>
                      <dd className="whitespace-pre-wrap text-clinic-heading">
                        {p.medical_history || '—'}
                      </dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="text-xs font-medium uppercase text-clinic-muted">Allergies</dt>
                      <dd className="whitespace-pre-wrap text-clinic-heading">{p.allergies || '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-xs font-medium uppercase text-clinic-muted">
                        Emergency contact
                      </dt>
                      <dd className="text-clinic-heading">
                        {p.emergency_contact_name
                          ? `${p.emergency_contact_name}${p.emergency_contact_phone ? ` (${p.emergency_contact_phone})` : ''}`
                          : '—'}
                      </dd>
                    </div>
                  </dl>
                </div>
                {can('patients.update') && (
                  <button type="button" className="btn-outline btn-sm" onClick={startEdit}>
                    Edit profile
                  </button>
                )}
              </>
            ) : (
              <form onSubmit={handleSaveProfile} className="grid gap-4 sm:grid-cols-2">
                {isWalkInAccount(p) && (
                  <label className="label sm:col-span-2">
                    Email
                    <input
                      className="input"
                      type="email"
                      placeholder="Add a real email for the patient (optional)"
                      value={editForm.email}
                      onChange={(e) => setEditForm((f) => ({ ...f, email: e.target.value }))}
                    />
                  </label>
                )}
                {['first_name', 'last_name', 'phone'].map((field) => (
                  <label key={field} className="label capitalize">
                    {field.replace('_', ' ')}
                    <input
                      className="input"
                      {...(field === 'phone' ? phoneInputProps() : { type: 'text' })}
                      {...(isPersonNameField(field) ? personNameInputProps() : {})}
                      placeholder={field === 'phone' ? PH_MOBILE_PLACEHOLDER : undefined}
                      value={editForm[field]}
                      onChange={(e) => setEditForm((f) => ({
                        ...f,
                        [field]: field === 'phone'
                          ? sanitizePhoneInput(e.target.value)
                          : isPersonNameField(field)
                            ? sanitizePersonNameInput(e.target.value)
                            : e.target.value,
                      }))}
                      onInput={isPersonNameField(field) ? (e) => setEditForm((f) => ({
                        ...f,
                        [field]: sanitizePersonNameInput(e.target.value),
                      })) : undefined}
                      required={field === 'phone'}
                    />
                    {(field === 'first_name' || field === 'last_name') && personNameError(editForm[field]) ? (
                      <span className="mt-1 block text-xs text-red-600">{personNameError(editForm[field])}</span>
                    ) : null}
                    {field === 'phone' && (
                      <span className="mt-1 block text-xs text-clinic-subtle">{PH_MOBILE_HINT}</span>
                    )}
                  </label>
                ))}
                <label className="label sm:col-span-2">
                  Date of birth
                  <input
                    className="input"
                    type="date"
                    min={minBirthIso()}
                    max={todayIso()}
                    value={editForm.date_of_birth}
                    onChange={(e) => setEditForm((f) => ({ ...f, date_of_birth: e.target.value }))}
                  />
                </label>
                <label className="label">
                  Sex
                  <select
                    className="input"
                    value={editForm.sex}
                    onChange={(e) => setEditForm((f) => ({ ...f, sex: e.target.value }))}
                  >
                    {SEX_OPTIONS.map((opt) => (
                      <option key={opt.value || 'blank'} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="label">
                  Civil status
                  <select
                    className="input"
                    value={editForm.civil_status}
                    onChange={(e) => setEditForm((f) => ({ ...f, civil_status: e.target.value }))}
                  >
                    {CIVIL_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value || 'blank'} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="label sm:col-span-2">
                  Address
                  <textarea
                    className="input min-h-[72px]"
                    value={editForm.address}
                    onChange={(e) => setEditForm((f) => ({ ...f, address: e.target.value }))}
                  />
                </label>
                <label className="label sm:col-span-2">
                  Medical history
                  <textarea
                    className="input min-h-[80px]"
                    value={editForm.medical_history}
                    onChange={(e) => setEditForm((f) => ({ ...f, medical_history: e.target.value }))}
                  />
                </label>
                <label className="label sm:col-span-2">
                  Allergies
                  <textarea
                    className="input min-h-[60px]"
                    value={editForm.allergies}
                    onChange={(e) => setEditForm((f) => ({ ...f, allergies: e.target.value }))}
                  />
                </label>
                <label className="label">
                  Emergency contact name
                  <input
                    className="input"
                    value={editForm.emergency_contact_name}
                    onChange={(e) =>
                      setEditForm((f) => ({ ...f, emergency_contact_name: e.target.value }))
                    }
                  />
                </label>
                <label className="label">
                  Emergency contact phone
                  <input
                    className="input"
                    {...phoneInputProps()}
                    placeholder={PH_MOBILE_PLACEHOLDER}
                    value={editForm.emergency_contact_phone}
                    onChange={(e) =>
                      setEditForm((f) => ({
                        ...f,
                        emergency_contact_phone: sanitizePhoneInput(e.target.value),
                      }))
                    }
                  />
                </label>
                <div className="flex gap-2 sm:col-span-2">
                  <button type="submit" className="btn-primary btn-sm" disabled={updateMutation.isPending}>
                    <ButtonPending pending={updateMutation.isPending} pendingLabel="Saving…">
                      Save
                    </ButtonPending>
                  </button>
                  <button type="button" className="btn-ghost btn-sm" onClick={() => setEditForm(null)}>
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {tab === 'treatments' && can('treatments.view') && (
          <QueryState isLoading={treatments.isLoading} isError={treatments.isError} error={treatments.error}>
            {can('treatments.create') && (
              <form
                className="card mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const fd = new FormData(e.target);
                  try {
                    await createTreatment.mutateAsync({
                      procedure: fd.get('procedure'),
                      title: fd.get('procedure'),
                      treatment_date: fd.get('treatment_date'),
                      tooth_numbers: fd.get('tooth_numbers'),
                      amount_charged: fd.get('amount_charged') || 0,
                      amount_paid: fd.get('amount_paid') || 0,
                      next_appointment_date: fd.get('next_appointment_date') || null,
                      notes: fd.get('notes'),
                    });
                    setMessage('Treatment record added.');
                    e.target.reset();
                  } catch (err) {
                    setError(parseApiError(err));
                  }
                }}
              >
                <input name="procedure" className="input" placeholder="Procedure *" required />
                <input name="treatment_date" type="date" className="input" required />
                <input name="tooth_numbers" className="input" placeholder="Tooth no." />
                <input
                  name="amount_charged"
                  className="input"
                  {...decimalInputProps()}
                  placeholder="Charged"
                  onChange={(e) => {
                    e.target.value = sanitizeDecimalInput(e.target.value);
                  }}
                />
                <input
                  name="amount_paid"
                  className="input"
                  {...decimalInputProps()}
                  placeholder="Paid"
                  onChange={(e) => {
                    e.target.value = sanitizeDecimalInput(e.target.value);
                  }}
                />
                <input name="next_appointment_date" type="date" className="input" />
                <input name="notes" className="input sm:col-span-2 lg:col-span-4" placeholder="Notes" />
                <button type="submit" className="btn-primary btn-sm sm:col-span-2 lg:col-span-4">
                  Add treatment
                </button>
              </form>
            )}
            <DataTable
              columns={[
                { key: 'treatment_date', label: 'Date', render: (r) => formatDate(r.treatment_date) },
                { key: 'tooth_numbers', label: 'Tooth no.', render: (r) => r.tooth_numbers || '—' },
                {
                  key: 'procedure',
                  label: 'Procedure',
                  render: (r) => r.display_procedure || r.procedure || r.title || '—',
                },
                { key: 'dentist_name', label: 'Dentist', render: (r) => r.dentist_name || '—' },
                { key: 'amount_charged', label: 'Charged', render: (r) => formatPrice(r.amount_charged) },
                { key: 'amount_paid', label: 'Paid', render: (r) => formatPrice(r.amount_paid) },
                {
                  key: 'next_appointment_date',
                  label: 'Next appt.',
                  render: (r) => (r.next_appointment_date ? formatDate(r.next_appointment_date) : '—'),
                },
                { key: 'notes', label: 'Notes' },
                {
                  key: 'actions',
                  label: '',
                  render: (r) => (
                    <ClinicalRecordActions
                      record={r}
                      fields={[
                        { name: 'procedure', type: 'text' },
                        { name: 'treatment_date', type: 'date' },
                        { name: 'tooth_numbers', type: 'text' },
                        { name: 'amount_charged', type: 'number' },
                        { name: 'amount_paid', type: 'number' },
                        { name: 'next_appointment_date', type: 'date' },
                        { name: 'notes', type: 'text' },
                      ]}
                      canUpdate={can('treatments.update')}
                      canDelete={can('treatments.delete')}
                      onUpdate={(data) => updateTreatment.mutateAsync({ id: r.id, data })}
                      onDelete={() => deleteTreatment.mutateAsync(r.id)}
                    />
                  ),
                },
              ]}
              rows={treatments.data || []}
              emptyMessage="No treatment records."
              renderMobileCard={(r) => (
                <TreatmentRecordCard
                  record={r}
                  canUpdate={can('treatments.update')}
                  canDelete={can('treatments.delete')}
                  onUpdate={(data) => updateTreatment.mutateAsync({ id: r.id, data })}
                  onDelete={() => deleteTreatment.mutateAsync(r.id)}
                />
              )}
            />
          </QueryState>
        )}

        {tab === 'orthodontic' && can('treatments.view') && (
          <>
          <BracesSchedulePanel
            plans={bracesPlans.data}
            canCancelEntirePlan={basePath === '/admin'}
            onCancelEntirePlan={async (planId, reason) => {
              await cancelEntirePlan.mutateAsync({ planId, reason });
              setMessage('The remaining braces visits were cancelled.');
            }}
          />
          <QueryState isLoading={orthodontic.isLoading} isError={orthodontic.isError} error={orthodontic.error}>
            {can('treatments.create') && (
              <form
                className="card mb-4 grid gap-3 sm:grid-cols-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const fd = new FormData(e.target);
                  try {
                    await createOrthodontic.mutateAsync({
                      phase: fd.get('phase'),
                      progress_notes: fd.get('progress_notes'),
                      next_adjustment_date: fd.get('next_adjustment_date') || null,
                      adjustment_interval_weeks: fd.get('adjustment_interval_weeks')
                        ? Number(fd.get('adjustment_interval_weeks'))
                        : null,
                    });
                    setMessage('Orthodontic record added.');
                    e.target.reset();
                  } catch (err) {
                    setError(parseApiError(err));
                  }
                }}
              >
                <input name="phase" className="input" placeholder="Phase" />
                <input name="progress_notes" className="input" placeholder="Progress notes" />
                <input name="next_adjustment_date" type="date" className="input" placeholder="Next adjustment" />
                <input
                  name="adjustment_interval_weeks"
                  className="input"
                  {...integerInputProps()}
                  placeholder="Interval (weeks)"
                  onChange={(e) => {
                    e.target.value = sanitizeDigits(e.target.value);
                  }}
                />
                <button type="submit" className="btn-primary btn-sm sm:col-span-2">Add record</button>
              </form>
            )}
            <DataTable
              columns={[
                { key: 'phase', label: 'Phase' },
                { key: 'progress_notes', label: 'Progress' },
                {
                  key: 'next_adjustment_date',
                  label: 'Next adjustment',
                  render: (r) =>
                    r.next_adjustment_date ? formatDate(r.next_adjustment_date) : '—',
                },
                {
                  key: 'interval',
                  label: 'Interval',
                  render: (r) =>
                    r.adjustment_interval_weeks ? `${r.adjustment_interval_weeks} wks` : '—',
                },
                { key: 'updated_at', label: 'Updated', render: (r) => formatDateTime(r.updated_at) },
                {
                  key: 'actions',
                  label: '',
                  render: (r) => (
                    <div className="space-y-2">
                      {can('treatments.create') && r.next_adjustment_date && (
                        <button
                          type="button"
                          className="btn-primary btn-sm"
                          disabled={scheduleOrthodonticNext.isPending}
                          onClick={async () => {
                            try {
                              await scheduleOrthodonticNext.mutateAsync(r.id);
                              setMessage('Next adjustment appointment scheduled.');
                            } catch (err) {
                              setError(parseApiError(err));
                            }
                          }}
                        >
                          Schedule next adjustment
                        </button>
                      )}
                      <ClinicalRecordActions
                        record={r}
                        fields={[
                          { name: 'phase', type: 'text' },
                          { name: 'progress_notes', type: 'text' },
                          { name: 'next_adjustment_date', type: 'date' },
                          { name: 'adjustment_interval_weeks', type: 'number' },
                        ]}
                        canUpdate={can('treatments.update')}
                        canDelete={can('treatments.delete')}
                        onUpdate={(data) =>
                          updateOrthodontic.mutateAsync({
                            id: r.id,
                            data: {
                              ...data,
                              adjustment_interval_weeks: data.adjustment_interval_weeks
                                ? Number(data.adjustment_interval_weeks)
                                : null,
                            },
                          })
                        }
                        onDelete={() => deleteOrthodontic.mutateAsync(r.id)}
                      />
                    </div>
                  ),
                },
              ]}
              rows={orthodontic.data || []}
              emptyMessage="No orthodontic records."
              renderMobileCard={(r) => (
                <OrthodonticRecordCard
                  record={r}
                  canUpdate={can('treatments.update')}
                  canDelete={can('treatments.delete')}
                  onUpdate={(data) =>
                    updateOrthodontic.mutateAsync({
                      id: r.id,
                      data: {
                        ...data,
                        adjustment_interval_weeks: data.adjustment_interval_weeks
                          ? Number(data.adjustment_interval_weeks)
                          : null,
                      },
                    })
                  }
                  onDelete={() => deleteOrthodontic.mutateAsync(r.id)}
                  onScheduleNext={
                    can('treatments.create') && r.next_adjustment_date
                      ? async (record) => {
                          try {
                            await scheduleOrthodonticNext.mutateAsync(record.id);
                            setMessage('Next adjustment appointment scheduled.');
                          } catch (err) {
                            setError(parseApiError(err));
                          }
                        }
                      : null
                  }
                  scheduling={scheduleOrthodonticNext.isPending}
                />
              )}
            />
          </QueryState>
          </>
        )}

        {tab === 'surgical' && can('treatments.view') && (
          <QueryState isLoading={surgical.isLoading} isError={surgical.isError} error={surgical.error}>
            {can('treatments.create') && (
              <form
                className="card mb-4 grid gap-3 sm:grid-cols-3"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const fd = new FormData(e.target);
                  try {
                    await createSurgical.mutateAsync({
                      procedure_name: fd.get('procedure_name'),
                      surgery_date: fd.get('surgery_date'),
                      notes: fd.get('notes'),
                    });
                    setMessage('Surgical record added.');
                    e.target.reset();
                  } catch (err) {
                    setError(parseApiError(err));
                  }
                }}
              >
                <input name="procedure_name" className="input" placeholder="Procedure" required />
                <input name="surgery_date" type="date" className="input" required />
                <textarea
                  name="notes"
                  className="input min-h-28 sm:col-span-3"
                  placeholder="Surgical notes"
                  rows={4}
                />
                <button type="submit" className="btn-primary btn-sm sm:col-span-3">Add surgical record</button>
              </form>
            )}
            <DataTable
              columns={[
                { key: 'procedure_name', label: 'Procedure' },
                { key: 'surgery_date', label: 'Date', render: (r) => formatDate(r.surgery_date) },
                {
                  key: 'notes',
                  label: 'Notes',
                  render: (r) => (
                    <span className="block max-w-md whitespace-pre-wrap">{r.notes || '—'}</span>
                  ),
                },
                {
                  key: 'actions',
                  label: '',
                  render: (r) => (
                    <ClinicalRecordActions
                      record={r}
                      fields={[
                        { name: 'procedure_name', type: 'text' },
                        { name: 'surgery_date', type: 'date' },
                        { name: 'notes', type: 'textarea' },
                      ]}
                      canUpdate={can('treatments.update')}
                      canDelete={can('treatments.delete')}
                      onUpdate={(data) => updateSurgical.mutateAsync({ id: r.id, data })}
                      onDelete={() => deleteSurgical.mutateAsync(r.id)}
                    />
                  ),
                },
              ]}
              rows={surgical.data || []}
              emptyMessage="No surgical records."
              renderMobileCard={(r) => (
                <SurgicalRecordCard
                  record={r}
                  canUpdate={can('treatments.update')}
                  canDelete={can('treatments.delete')}
                  onUpdate={(data) => updateSurgical.mutateAsync({ id: r.id, data })}
                  onDelete={() => deleteSurgical.mutateAsync(r.id)}
                />
              )}
            />
          </QueryState>
        )}

        {tab === 'prescriptions' && can('treatments.view') && (
          <QueryState
            isLoading={prescriptions.isLoading}
            isError={prescriptions.isError}
            error={prescriptions.error}
          >
            {can('treatments.create') && (
              <form
                className="card mb-4 grid gap-3 sm:grid-cols-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const fd = new FormData(e.target);
                  try {
                    await createPrescription.mutateAsync({
                      medication: fd.get('medication'),
                      dosage: fd.get('dosage'),
                      prescribed_date: fd.get('prescribed_date'),
                      instructions: fd.get('instructions'),
                    });
                    setMessage('Prescription added.');
                    e.target.reset();
                  } catch (err) {
                    setError(parseApiError(err));
                  }
                }}
              >
                <input name="medication" className="input" placeholder="Medication" required />
                <input name="dosage" className="input" placeholder="Dosage" required />
                <input name="prescribed_date" type="date" className="input" required />
                <input name="instructions" className="input" placeholder="Instructions" />
                <button type="submit" className="btn-primary btn-sm sm:col-span-2">
                  Add prescription
                </button>
              </form>
            )}
            <DataTable
              columns={[
                { key: 'medication', label: 'Medication' },
                { key: 'dosage', label: 'Dosage' },
                {
                  key: 'prescribed_date',
                  label: 'Date',
                  render: (r) => formatDate(r.prescribed_date),
                },
                { key: 'instructions', label: 'Instructions' },
                {
                  key: 'prescribed_by_name',
                  label: 'Prescribed by',
                  render: (r) => r.prescribed_by_name || '—',
                },
                {
                  key: 'actions',
                  label: '',
                  render: (r) => (
                    <ClinicalRecordActions
                      record={r}
                      fields={[
                        { name: 'medication', type: 'text' },
                        { name: 'dosage', type: 'text' },
                        { name: 'prescribed_date', type: 'date' },
                        { name: 'instructions', type: 'text' },
                      ]}
                      canUpdate={can('treatments.update')}
                      canDelete={can('treatments.delete')}
                      onUpdate={(data) => updatePrescription.mutateAsync({ id: r.id, data })}
                      onDelete={() => deletePrescription.mutateAsync(r.id)}
                    />
                  ),
                },
              ]}
              rows={prescriptions.data || []}
              emptyMessage="No prescriptions."
              renderMobileCard={(r) => (
                <PrescriptionRecordCard
                  record={r}
                  canUpdate={can('treatments.update')}
                  canDelete={can('treatments.delete')}
                  onUpdate={(data) => updatePrescription.mutateAsync({ id: r.id, data })}
                  onDelete={() => deletePrescription.mutateAsync(r.id)}
                />
              )}
            />
          </QueryState>
        )}

        {tab === 'timeline' && can('treatments.view') && (
          <QueryState
            isLoading={
              treatments.isLoading ||
              orthodontic.isLoading ||
              surgical.isLoading ||
              prescriptions.isLoading
            }
            isError={
              treatments.isError ||
              orthodontic.isError ||
              surgical.isError ||
              prescriptions.isError
            }
            error={
              treatments.error || orthodontic.error || surgical.error || prescriptions.error
            }
          >
            <div className="card">
              <TreatmentTimeline
                treatments={treatments.data || []}
                orthodontic={orthodontic.data || []}
                surgical={surgical.data || []}
                prescriptions={prescriptions.data || []}
              />
            </div>
          </QueryState>
        )}

        {tab === 'appointments' && (
          <QueryState
            isLoading={appointments.isLoading}
            isError={appointments.isError}
            error={appointments.error}
            onRetry={() => appointments.refetch()}
          >
            <DataTable
              columns={appointmentColumns}
              rows={apptRows}
              emptyMessage="No appointments found for this patient."
              renderMobileCard={(r) => <PatientDetailAppointmentCard appointment={r} />}
            />
            <Pagination page={apptPage} totalPages={apptTotalPages} onPageChange={setApptPage} />
          </QueryState>
        )}

        {tab === 'billing' && (
          <QueryState
            isLoading={billing.isLoading}
            isError={billing.isError}
            error={billing.error}
            onRetry={() => billing.refetch()}
          >
            {can('billing.view') && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-clinic-subtle">
                  View-only here. Record payments in Billing Desk.
                </p>
                <Link
                  to={`${path('/billing')}?patient_id=${id}`}
                  className="btn-primary btn-sm"
                >
                  Open in Billing Desk →
                </Link>
              </div>
            )}
            <DataTable
              columns={billingColumns}
              rows={billRows}
              emptyMessage="No billing records found for this patient."
              renderMobileCard={(r) => (
                <PatientDetailBillingCard record={r} onPrintReceipt={setReceiptRecord} />
              )}
            />
            <Pagination page={billPage} totalPages={billTotalPages} onPageChange={setBillPage} />
          </QueryState>
        )}
      </QueryState>

      <BillingReceiptModal
        open={Boolean(receiptRecord)}
        record={receiptRecord}
        patientName={p?.full_name || p?.email}
        onClose={() => setReceiptRecord(null)}
      />
    </div>
  );
}
