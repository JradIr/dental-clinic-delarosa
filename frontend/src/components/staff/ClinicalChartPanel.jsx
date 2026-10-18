import Avatar from '../common/Avatar';
import ClinicalRecordActions from '../clinical/ClinicalRecordActions';
import DentalChartPanel from '../clinical/DentalChartPanel';
import DataTable from '../common/DataTable';
import QueryState from '../common/QueryState';
import PatientIntakeSummary from './PatientIntakeSummary';
import { usePatientMedicalAttachments } from '../../hooks/useMedicalAttachments';
import { usePatientInformedConsent } from '../../hooks/useDentalChart';
import {
  formatDate,
  formatDateTime,
  formatPrice,
} from '../../utils/formatters';
import { formatCivilStatus, formatSex } from '../../utils/patientDemographics';
import { getPaymentStatusLabel, getStatusBadgeClass } from '../../utils/appointmentStatus';
import { ROLES } from '../../utils/constants';
import { formatPatientEmail, isWalkInAccount } from '../../utils/patientAccount';
import { decimalInputProps, sanitizeDecimalInput } from '../../utils/numericInput';

const TREATMENT_FIELDS = [
  { name: 'procedure', type: 'text', label: 'Procedure' },
  { name: 'treatment_date', type: 'date', label: 'Date' },
  { name: 'tooth_numbers', type: 'text', label: 'Tooth no.' },
  { name: 'amount_charged', type: 'number', label: 'Charged' },
  { name: 'amount_paid', type: 'number', label: 'Paid' },
  { name: 'next_appointment_date', type: 'date', label: 'Next appt.' },
  { name: 'notes', type: 'text', label: 'Notes' },
];

export default function ClinicalChartPanel({
  patient,
  patientId,
  treatments,
  billingRows,
  canViewTreatments,
  canCreateTreatment,
  canUpdateTreatment,
  canDeleteTreatment,
  canEditChart,
  createTreatment,
  updateTreatment,
  deleteTreatment,
  onMessage,
  onError,
  onChartDirty,
}) {
  const attachments = usePatientMedicalAttachments(patientId, Boolean(patientId));
  const consent = usePatientInformedConsent(patientId, Boolean(patientId));

  if (!patient) {
    return null;
  }

  const treatmentColumns = [
    {
      key: 'treatment_date',
      label: 'Date',
      render: (r) => formatDate(r.treatment_date),
    },
    { key: 'tooth_numbers', label: 'Tooth no.', render: (r) => r.tooth_numbers || '—' },
    {
      key: 'procedure',
      label: 'Procedure',
      render: (r) => r.display_procedure || r.procedure || r.title || '—',
    },
    {
      key: 'dentist_name',
      label: 'Dentist',
      render: (r) => r.dentist_name || '—',
    },
    {
      key: 'amount_charged',
      label: 'Charged',
      render: (r) => formatPrice(r.amount_charged),
    },
    {
      key: 'amount_paid',
      label: 'Paid',
      render: (r) => formatPrice(r.amount_paid),
    },
    {
      key: 'next_appointment_date',
      label: 'Next appt.',
      render: (r) => (r.next_appointment_date ? formatDate(r.next_appointment_date) : '—'),
    },
    {
      key: 'actions',
      label: '',
      render: (r) =>
        canUpdateTreatment || canDeleteTreatment ? (
          <ClinicalRecordActions
            record={r}
            fields={TREATMENT_FIELDS}
            canUpdate={canUpdateTreatment}
            canDelete={canDeleteTreatment}
            onUpdate={(data) => updateTreatment.mutateAsync({ id: r.id, data })}
            onDelete={() => deleteTreatment.mutateAsync(r.id)}
          />
        ) : null,
    },
  ];

  return (
    <div className="max-h-[calc(100vh-12rem)] space-y-6 overflow-y-auto pr-1 [scrollbar-width:thin]">
      <section className="card space-y-4">
        <div className="flex items-center gap-4 border-b border-slate-100 pb-4">
          <Avatar
            user={{
              ...patient,
              role_slugs: patient.role_slugs?.length ? patient.role_slugs : [ROLES.USER],
            }}
            size="lg"
          />
          <div>
            <p className="font-semibold text-clinic-heading">
              {patient.full_name || `${patient.first_name} ${patient.last_name}`.trim()}
            </p>
            <p className="text-sm text-clinic-subtle">{formatPatientEmail(patient)}</p>
            {isWalkInAccount(patient) && (
              <span className="badge mt-1 bg-amber-100 text-amber-800">Walk-in account</span>
            )}
          </div>
        </div>
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="text-xs font-medium uppercase text-clinic-muted">Phone</dt>
            <dd className="text-clinic-heading">{patient.phone || '—'}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase text-clinic-muted">Date of birth</dt>
            <dd className="text-clinic-heading">
              {patient.date_of_birth ? formatDate(patient.date_of_birth) : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase text-clinic-muted">Age</dt>
            <dd className="text-clinic-heading">
              {patient.age != null ? `${patient.age} years` : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase text-clinic-muted">Sex</dt>
            <dd className="text-clinic-heading">{formatSex(patient.sex)}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase text-clinic-muted">Civil status</dt>
            <dd className="text-clinic-heading">{formatCivilStatus(patient.civil_status)}</dd>
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <dt className="text-xs font-medium uppercase text-clinic-muted">Address</dt>
            <dd className="whitespace-pre-wrap text-clinic-heading">{patient.address || '—'}</dd>
          </div>
        </dl>
      </section>

      <section className="card space-y-4">
        <h3 className="font-semibold text-clinic-heading">Medical record</h3>
        <PatientIntakeSummary patient={patient} />
      </section>

      {canViewTreatments && (
        <section className="card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold text-clinic-heading">Treatment record</h3>
          </div>

          {canCreateTreatment && (
            <form
              className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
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
                  onMessage('Treatment record added.');
                  e.target.reset();
                } catch (err) {
                  onError(err);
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
              <input name="next_appointment_date" type="date" className="input" placeholder="Next appt." />
              <input name="notes" className="input sm:col-span-2 lg:col-span-3" placeholder="Notes" />
              <button type="submit" className="btn-primary btn-sm lg:col-span-1">
                Add row
              </button>
            </form>
          )}

          <QueryState
            isLoading={treatments.isLoading}
            isError={treatments.isError}
            error={treatments.error}
          >
            <DataTable
              columns={treatmentColumns}
              rows={treatments.data || []}
              emptyMessage="No treatment records yet."
            />
          </QueryState>
        </section>
      )}

      <section className="card space-y-4">
        <DentalChartPanel
          patientId={patientId}
          canEdit={canEditChart}
          onMessage={onMessage}
          onError={onError}
          onDirtyChange={onChartDirty}
        />
      </section>

      <section className="card space-y-4">
        <h3 className="font-semibold text-clinic-heading">Informed consent</h3>
        <QueryState isLoading={consent.isLoading} isError={consent.isError} error={consent.error}>
          {consent.data ? (
            <div className="space-y-2">
              <p className="text-sm text-clinic-body">
                Signed by <span className="font-medium">{consent.data.signer_name}</span> on{' '}
                {formatDateTime(consent.data.signed_at)}
              </p>
              {consent.data.patient_signature_url && (
                <img
                  src={consent.data.patient_signature_url}
                  alt="Patient signature"
                  className="max-h-24 rounded border border-slate-200 bg-white p-2"
                />
              )}
            </div>
          ) : (
            <p className="text-sm text-clinic-subtle">Not signed yet.</p>
          )}
        </QueryState>
      </section>

      <section className="card space-y-4">
        <h3 className="font-semibold text-clinic-heading">Medical file attachments</h3>
        <QueryState
          isLoading={attachments.isLoading}
          isError={attachments.isError}
          error={attachments.error}
        >
          {attachments.data?.length ? (
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {attachments.data.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div>
                    <p className="font-medium text-clinic-heading">
                      {item.caption || item.original_filename || `File #${item.id}`}
                    </p>
                    <p className="text-xs text-clinic-subtle">{formatDateTime(item.created_at)}</p>
                  </div>
                  {item.file_url && (
                    <a
                      href={item.file_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-outline btn-sm"
                    >
                      {item.is_pdf ? 'View PDF' : 'View file'}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-clinic-subtle">No medical files uploaded by the patient.</p>
          )}
        </QueryState>
      </section>

      <section className="card space-y-4">
        <h3 className="font-semibold text-clinic-heading">Recent billing</h3>
        {billingRows?.length ? (
          <ul className="divide-y divide-slate-100">
            {billingRows.slice(0, 5).map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="font-medium text-clinic-heading">{row.description || 'Billing record'}</p>
                  <p className="text-xs text-clinic-subtle">
                    Paid {formatPrice(row.amount_paid)} of {formatPrice(row.total_amount)}
                  </p>
                </div>
                <span className={`badge ${getStatusBadgeClass(row.payment_status)}`}>
                  {getPaymentStatusLabel(row.payment_status)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-clinic-subtle">No billing records.</p>
        )}
      </section>
    </div>
  );
}
