import {
  MEDICAL_CONDITIONS,
  MEDICAL_QUESTIONS,
} from '../../config/patientIntake';

const INTAKE_FIELDS = [
  ['nickname', 'Nickname'],
  ['religion', 'Religion'],
  ['nationality', 'Nationality'],
  ['occupation', 'Occupation'],
  ['dental_insurance', 'Dental insurance'],
  ['office_no', 'Office no.'],
  ['parent_guardian_name', "Parent/guardian's name"],
  ['referral_source', 'Referral source'],
  ['blood_type', 'Blood type'],
  ['previous_physician', 'Previous physician (Dr.)'],
  ['last_dental_visit', 'Last dental visit'],
  ['physician_name', 'Physician name (Dr.)'],
  ['physician_specialty', 'Physician specialty'],
  ['physician_office', 'Physician office no.'],
  ['reason_for_consultation', 'Reason for consultation'],
  ['dental_history', 'Dental history'],
];

function SummaryField({ label, value, wide }) {
  if (!value) return null;
  return (
    <div className={wide ? 'sm:col-span-2 lg:col-span-3' : ''}>
      <dt className="text-xs font-medium uppercase text-clinic-muted">{label}</dt>
      <dd className="whitespace-pre-wrap text-clinic-heading">{value}</dd>
    </div>
  );
}

export default function PatientIntakeSummary({ patient }) {
  const intake = patient?.patient_intake || {};
  const hasIntake = INTAKE_FIELDS.some(([key]) => intake[key]);
  const hasQuestionnaire = MEDICAL_QUESTIONS.some(
    (q) => intake.medical_questionnaire?.[q.key]
  );
  const hasConditions = (intake.medical_conditions || []).length > 0;
  const hasCoreMedical =
    patient?.medical_history ||
    patient?.allergies ||
    patient?.emergency_contact_name ||
    patient?.emergency_contact_phone;

  if (!hasIntake && !hasQuestionnaire && !hasConditions && !hasCoreMedical) {
    return (
      <p className="text-sm text-clinic-subtle">No medical record on file yet.</p>
    );
  }

  const conditions = (intake.medical_conditions || [])
    .map((key) => MEDICAL_CONDITIONS.find((c) => c.key === key)?.label || key)
    .filter(Boolean);

  const answeredQuestions = MEDICAL_QUESTIONS.filter(
    (q) => intake.medical_questionnaire?.[q.key]
  );

  return (
    <div className="space-y-6 text-sm">
      {hasCoreMedical && (
        <div>
          <h4 className="mb-3 text-sm font-semibold text-clinic-heading">Medical history & contacts</h4>
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <SummaryField label="Medical history" value={patient.medical_history} wide />
            <SummaryField label="Allergies" value={patient.allergies} wide />
            <SummaryField
              label="Emergency contact"
              value={
                patient.emergency_contact_name
                  ? `${patient.emergency_contact_name}${
                      patient.emergency_contact_phone
                        ? ` (${patient.emergency_contact_phone})`
                        : ''
                    }`
                  : patient.emergency_contact_phone || ''
              }
            />
          </dl>
        </div>
      )}

      {hasIntake && (
        <div>
          <h4 className="mb-3 text-sm font-semibold text-clinic-heading">Patient information</h4>
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {INTAKE_FIELDS.map(([key, label]) => (
              <SummaryField
                key={key}
                label={label}
                value={intake[key]}
                wide={key.includes('reason') || key.includes('history')}
              />
            ))}
          </dl>
        </div>
      )}

      {hasConditions && (
        <div>
          <h4 className="mb-2 text-sm font-semibold text-clinic-heading">Medical conditions</h4>
          <p className="text-clinic-body">{conditions.join(', ')}</p>
        </div>
      )}

      {answeredQuestions.length > 0 && (
        <div>
          <h4 className="mb-2 text-sm font-semibold text-clinic-heading">Medical questionnaire</h4>
          <dl className="space-y-2">
            {answeredQuestions.map((q) => (
              <div key={q.key} className="clinical-muted-surface rounded-lg px-3 py-2">
                <dt className="text-clinic-body">{q.label}</dt>
                <dd className="font-medium capitalize text-clinic-heading">
                  {intake.medical_questionnaire[q.key]}
                  {q.detailKey && intake.medical_questionnaire[q.key] === 'yes' &&
                    intake.medical_questionnaire[q.detailKey] && (
                      <span className="mt-1 block text-sm font-normal normal-case text-clinic-body">
                        {intake.medical_questionnaire[q.detailKey]}
                      </span>
                    )}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  );
}
