import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FiSearch, FiUser, FiGrid } from 'react-icons/fi';
import { usePatients } from '../../hooks/usePatients';
import { usePermission } from '../../hooks/usePermission';
import { getNavItemsForPrefix } from '../../utils/constants';
import { unwrapList } from '../../utils/formatters';

function patientLabel(patient) {
  return (
    patient.full_name ||
    [patient.first_name, patient.last_name].filter(Boolean).join(' ') ||
    patient.email ||
    'Patient'
  );
}

export default function StaffHeaderSearch({ basePath, onFocus }) {
  const navigate = useNavigate();
  const { can } = usePermission();
  const canPatients = can('patients.view');
  const inputId = useId();
  const rootRef = useRef(null);
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(query.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  const patientsQuery = usePatients(
    { search: debounced || undefined, page: 1 },
    { enabled: canPatients && debounced.length >= 2 },
  );
  const patients = unwrapList(patientsQuery.data).slice(0, 8);

  const pages = useMemo(() => {
    if (!debounced) return [];
    const needle = debounced.toLowerCase();
    return getNavItemsForPrefix(basePath)
      .filter((item) => !item.permission || can(item.permission))
      .filter((item) => item.label.toLowerCase().includes(needle))
      .slice(0, 5);
  }, [basePath, can, debounced]);

  const showPanel = open && query.trim().length > 0;
  const typedEnough = debounced.length >= 2;
  const searchingPatients = canPatients && debounced.length >= 2 && patientsQuery.isFetching;
  const hasResults = pages.length > 0 || patients.length > 0;

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
        event.target.blur?.();
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const goTo = (path) => {
    setOpen(false);
    setQuery('');
    navigate(path);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const term = query.trim();
    if (!term) return;
    if (patients[0]) {
      goTo(`${basePath}/patients/${patients[0].id}`);
      return;
    }
    if (pages[0]) {
      goTo(`${basePath}${pages[0].path}`);
      return;
    }
    if (canPatients) {
      goTo(`${basePath}/patients?q=${encodeURIComponent(term)}&page=1`);
    }
  };

  return (
    <form className="staff-header-search" onSubmit={handleSubmit} ref={rootRef} role="search">
      <div className="staff-header-search__field">
        <FiSearch className="h-4 w-4 shrink-0 text-clinic-muted" aria-hidden />
        <input
          id={inputId}
          type="search"
          className="staff-header-search__input"
          placeholder="Search patients or pages"
          value={query}
          autoComplete="off"
          aria-label="Search patients or pages"
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => {
            setOpen(true);
            onFocus?.();
          }}
        />
      </div>
      {showPanel && (
        <div className="staff-header-search__results" aria-label="Search results">
          {query.trim().length > 0 && query.trim().length < 2 && (
            <p className="staff-header-search__empty">Type at least 2 characters to see patients.</p>
          )}
          {searchingPatients && patients.length === 0 && (
            <p className="staff-header-search__empty">Searching patients…</p>
          )}
          {typedEnough && !searchingPatients && !hasResults && (
            <p className="staff-header-search__empty">No matches for “{query.trim()}”.</p>
          )}
          {pages.length > 0 && (
            <div>
              <p className="staff-header-search__label">Pages</p>
              {pages.map((item) => (
                <button
                  key={item.path}
                  type="button"
                  className="staff-header-search__item"
                  onClick={() => goTo(`${basePath}${item.path}`)}
                >
                  <FiGrid className="h-4 w-4 shrink-0 text-clinic-muted" aria-hidden />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          )}
          {patients.length > 0 && (
            <div>
              <p className="staff-header-search__label">Patients</p>
              {patients.map((patient) => (
                <button
                  key={patient.id}
                  type="button"
                  className="staff-header-search__item"
                  onClick={() => goTo(`${basePath}/patients/${patient.id}`)}
                >
                  <FiUser className="h-4 w-4 shrink-0 text-clinic-muted" aria-hidden />
                  <span className="min-w-0">
                    <span className="block truncate">{patientLabel(patient)}</span>
                    {(patient.email || patient.phone) && (
                      <span className="block truncate text-xs text-clinic-muted">
                        {patient.email || patient.phone}
                      </span>
                    )}
                  </span>
                </button>
              ))}
            </div>
          )}
          {canPatients && query.trim() && (
            <Link
              to={`${basePath}/patients?q=${encodeURIComponent(query.trim())}&page=1`}
              className="staff-header-search__more"
              onClick={() => {
                setOpen(false);
                setQuery('');
              }}
            >
              View all patient results
            </Link>
          )}
        </div>
      )}
    </form>
  );
}
