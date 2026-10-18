import { useEffect, useState } from 'react';
import { usePatients } from '../../hooks/usePatients';
import { unwrapList } from '../../utils/formatters';
import { formatPatientOptionLabel } from '../../utils/patientAccount';

function patientName(patient) {
  return (
    patient.full_name ||
    [patient.first_name, patient.last_name].filter(Boolean).join(' ') ||
    patient.email ||
    'Patient'
  );
}

/**
 * Type-to-search patient picker. Matches appear as a list after 2 characters.
 */
export default function PatientSearchResults({
  selectedId,
  onSelect,
  extraPatients = [],
  required = false,
  label = 'Search patients',
  placeholder = 'Type a name, email, or phone',
}) {
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(query.trim()), 200);
    return () => window.clearTimeout(timer);
  }, [query]);

  const ready = debounced.length >= 2;
  const patientsQuery = usePatients(
    { search: ready ? debounced : undefined },
    { enabled: ready },
  );

  const fetched = ready ? unwrapList(patientsQuery.data) : [];
  const extraById = new Map();
  extraPatients.forEach((patient) => {
    if (patient?.id != null) extraById.set(patient.id, patient);
  });
  const needle = debounced.toLowerCase();
  const extras = [...extraById.values()].filter((patient) => {
    const blob = `${patientName(patient)} ${patient.email || ''} ${patient.phone || ''}`.toLowerCase();
    return blob.includes(needle) && !fetched.some((row) => row.id === patient.id);
  });
  const matches = [...extras, ...fetched];
  const selected = [...extraById.values(), ...fetched].find(
    (patient) => String(patient.id) === String(selectedId),
  );

  return (
    <div className="space-y-2">
      <label className="label">
        {label}
        <input
          type="search"
          className="input"
          placeholder={placeholder}
          value={query}
          autoComplete="off"
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      <input
        className="sr-only"
        tabIndex={-1}
        value={selectedId || ''}
        required={required}
        onChange={() => {}}
        aria-hidden
      />
      {selected && (
        <p className="text-sm text-clinic-body">
          Selected: <span className="font-medium text-clinic-heading">{patientName(selected)}</span>
        </p>
      )}
      {query.trim().length > 0 && query.trim().length < 2 && (
        <p className="text-sm text-clinic-muted">Type at least 2 characters to see matches.</p>
      )}
      {ready && patientsQuery.isFetching && matches.length === 0 && (
        <p className="text-sm text-clinic-muted">Searching…</p>
      )}
      {ready && !patientsQuery.isFetching && matches.length === 0 && (
        <p className="text-sm text-clinic-muted">No patients match “{debounced}”.</p>
      )}
      {ready && matches.length > 0 && (
        <ul
          className="max-h-64 overflow-auto rounded-lg border"
          style={{ borderColor: 'var(--color-border)', backgroundColor: 'var(--color-surface)' }}
          role="listbox"
          aria-label="Matching patients"
        >
          {matches.map((patient) => {
            const active = String(patient.id) === String(selectedId);
            return (
              <li key={patient.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={active}
                  className={`flex w-full flex-col items-start px-3 py-2 text-left text-sm hover:bg-clinic-50 ${
                    active ? 'bg-clinic-50 font-medium' : ''
                  }`}
                  onClick={() => {
                    onSelect(patient);
                    setQuery(patientName(patient));
                  }}
                >
                  <span className="text-clinic-heading">{formatPatientOptionLabel(patient)}</span>
                  {patient.email && (
                    <span className="text-xs text-clinic-muted">{patient.email}</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
