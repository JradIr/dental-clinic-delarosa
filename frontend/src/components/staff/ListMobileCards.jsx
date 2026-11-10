import { auditActorLabel, formatDate, formatDateTime, formatPrice, formatTime } from '../../utils/formatters';
import { formatPatientEmail, isWalkInAccount } from '../../utils/patientAccount';
import Avatar from '../common/Avatar';
import { ROLES } from '../../utils/constants';

export function PatientListMobileCard({ patient, onOpen }) {
  const open = () => onOpen?.(patient);
  return (
    <article
      role="link"
      tabIndex={0}
      className="cursor-pointer rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
      onClick={open}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          open();
        }
      }}
    >
      <div className="flex items-start gap-3">
        <Avatar
          user={{
            ...patient,
            role_slugs: patient.role_slugs?.length ? patient.role_slugs : [ROLES.USER],
          }}
          size="sm"
        />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-clinic-heading">
            {patient.full_name || `${patient.first_name} ${patient.last_name}`.trim() || '—'}
          </p>
          <p className="mt-0.5 truncate text-sm text-clinic-subtle">{formatPatientEmail(patient)}</p>
          {patient.phone && <p className="text-sm text-clinic-body">{patient.phone}</p>}
        </div>
        <span
          className={`badge shrink-0 ${patient.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}
        >
          {patient.is_active ? 'Active' : 'Inactive'}
        </span>
      </div>
      {isWalkInAccount(patient) && (
        <span className="badge mt-2 bg-amber-100 text-amber-800">Walk-in account</span>
      )}
    </article>
  );
}

export function WaitingListMobileCard({
  row,
  canBook,
  onBookSuggested,
  onBookSlot,
  onRemove,
  booking,
  removing,
}) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-clinic-heading">
            {row.patient?.full_name || row.patient?.email || '—'}
          </p>
          <p className="mt-0.5 text-sm text-clinic-subtle">
            {row.patient?.phone || row.patient?.email || '—'}
          </p>
        </div>
        {(row.is_suggested || row.suggested_for_date) && (
          <span className="badge shrink-0 bg-clinic-100 text-clinic-700">Suggested</span>
        )}
      </div>
      <dl className="mt-3 space-y-1 text-sm">
        <div>
          <dt className="text-clinic-subtle">Preferred date</dt>
          <dd className="font-medium text-clinic-heading">
            {row.preferred_date ? formatDate(row.preferred_date) : '—'}
          </dd>
        </div>
        <div>
          <dt className="text-clinic-subtle">Preferred time</dt>
          <dd className="font-medium text-clinic-heading">
            {row.preferred_start_time ? formatTime(row.preferred_start_time) : '—'}
          </dd>
        </div>
        <div>
          <dt className="text-clinic-subtle">Procedures</dt>
          <dd className="text-clinic-body">
            {(row.procedures || []).map((p) => p.name).join(', ') || '—'}
          </dd>
        </div>
        {row.notes && (
          <div>
            <dt className="text-clinic-subtle">Notes</dt>
            <dd className="text-clinic-body">{row.notes}</dd>
          </div>
        )}
        <div>
          <dt className="text-clinic-subtle">Joined</dt>
          <dd className="text-clinic-body">{formatDate(row.created_at?.slice(0, 10))}</dd>
        </div>
      </dl>
      <div className="mt-4 flex flex-wrap gap-2">
        {canBook && row.suggested_for_date && (
          <button
            type="button"
            className="btn-primary btn-sm"
            onClick={() => onBookSuggested(row)}
            disabled={booking}
          >
            Book this slot
          </button>
        )}
        {canBook && (
          <button type="button" className="btn-outline btn-sm" onClick={() => onBookSlot(row)}>
            Book slot
          </button>
        )}
        <button
          type="button"
          className="btn-danger btn-sm"
          onClick={() => onRemove(row.id)}
          disabled={removing}
        >
          Remove
        </button>
      </div>
    </article>
  );
}

export function BracesDownPaymentMobileCard({ record, canApprove, onApprove, onReject }) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-clinic-heading">
            {record.patient?.full_name || record.patient?.email}
          </p>
          <p className="mt-0.5 text-sm text-clinic-subtle">{record.description || 'Down payment'}</p>
        </div>
        <p className="shrink-0 text-lg font-bold text-clinic-heading">{formatPrice(record.amount)}</p>
      </div>
      <div className="mt-3 flex items-center justify-between text-sm">
        <span className="capitalize text-clinic-body">{record.status}</span>
        <span className="text-clinic-subtle">{formatDate(record.created_at?.slice(0, 10))}</span>
      </div>
      {canApprove && record.status === 'pending' && (
        <div className="mt-4 flex flex-col gap-2">
          <button type="button" className="btn-primary min-h-12 w-full text-base" onClick={() => onApprove(record)}>
            Approve
          </button>
          <button type="button" className="btn-danger btn-sm flex-1" onClick={() => onReject(record.id)}>
            Reject
          </button>
        </div>
      )}
    </article>
  );
}

export function UserListMobileCard({ user, onOpen, canDeactivate, deactivating, onDeactivate }) {
  const open = () => onOpen?.(user);
  return (
    <article
      role="link"
      tabIndex={0}
      className="cursor-pointer rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
      onClick={open}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          open();
        }
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-clinic-heading">
            {user.full_name || `${user.first_name} ${user.last_name}`}
          </p>
          <p className="mt-0.5 truncate text-sm text-clinic-subtle">{user.email}</p>
          <p className="mt-1 text-sm capitalize text-clinic-body">
            {user.role_slugs?.join(', ') || '—'}
          </p>
        </div>
        <span
          className={`badge shrink-0 ${user.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}
        >
          {user.is_active ? 'Active' : 'Inactive'}
        </span>
      </div>
      {canDeactivate && (
        <button
          type="button"
          className="btn-danger btn-sm mt-3"
          onClick={(event) => {
            event.stopPropagation();
            onDeactivate?.();
          }}
          disabled={deactivating}
        >
          {deactivating ? 'Deactivating…' : 'Deactivate'}
        </button>
      )}
    </article>
  );
}

export function AuditLogMobileCard({ entry }) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium text-clinic-heading">
          {auditActorLabel(entry.actor)}
        </p>
        <span className="shrink-0 text-xs text-clinic-subtle">{formatDateTime(entry.created_at)}</span>
      </div>
      <p className="mt-2 text-sm">
        <span className="font-medium text-clinic-600">{entry.action}</span>
        <span className="text-clinic-subtle"> · {entry.module}</span>
      </p>
      <p className="mt-1 text-sm text-clinic-body">{entry.summary}</p>
    </article>
  );
}
