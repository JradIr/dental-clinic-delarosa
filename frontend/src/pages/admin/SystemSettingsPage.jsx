import { useLayoutEffect, useRef, useState } from 'react';
import PageHeader from '../../components/common/PageHeader';
import ErrorMessage from '../../components/common/ErrorMessage';
import AlertBanner from '../../components/common/AlertBanner';
import QueryState from '../../components/common/QueryState';
import DataTable from '../../components/common/DataTable';
import ProcedureCard from '../../components/staff/ProcedureCard';
import PackageCard from '../../components/staff/PackageCard';
import PaymentSettingsPanel from '../../components/admin/PaymentSettingsPanel';
import {
  useClinicSettings,
  useUpdateClinicSettings,
  useEmailSettings,
  useTestEmailSettings,
  useStaffProcedures,
  useCreateStaffProcedure,
  useDeleteStaffProcedure,
  useUpdateStaffProcedure,
  useStaffProcedurePackages,
  useCreateStaffProcedurePackage,
  useUpdateStaffProcedurePackage,
} from '../../hooks/useSettings';
import { usePermission } from '../../hooks/usePermission';
import { parseApiError, formatPrice } from '../../utils/formatters';
import {
  sanitizeDecimalInput,
  sanitizeDigits,
  sanitizeTimeInput,
  decimalInputProps,
  integerInputProps,
  blockNonTimeKeys,
  blockNonNumericKeys,
} from '../../utils/numericInput';
import { ButtonPending } from '../../components/common/LoadingSpinner';

const TIME_SETTING_KEYS = new Set([
  'clinic_open',
  'clinic_close',
  'lunch_start',
  'lunch_end',
]);
const DECIMAL_SETTING_KEYS = new Set(['no_show_fee']);
const INTEGER_SETTING_KEYS = new Set([
  'max_daily_patients',
  'pencil_booking_hours',
  'cancellation_window_hours',
]);

function settingInputMode(key) {
  if (TIME_SETTING_KEYS.has(key)) return 'text';
  if (DECIMAL_SETTING_KEYS.has(key) || /fee|price|amount/i.test(key)) return 'decimal';
  if (INTEGER_SETTING_KEYS.has(key) || /hours|days|max|count|limit|weeks|minutes/i.test(key)) {
    return 'numeric';
  }
  return 'text';
}

function settingKeyDown(key, event) {
  if (TIME_SETTING_KEYS.has(key)) {
    blockNonTimeKeys(event);
    return;
  }
  if (DECIMAL_SETTING_KEYS.has(key) || /fee|price|amount/i.test(key)) {
    blockNonNumericKeys(event, { allowDecimal: true });
    return;
  }
  if (INTEGER_SETTING_KEYS.has(key) || /hours|days|max|count|limit|weeks|minutes/i.test(key)) {
    blockNonNumericKeys(event);
  }
}

function sanitizeSettingValue(key, value) {
  if (TIME_SETTING_KEYS.has(key)) return sanitizeTimeInput(value);
  if (DECIMAL_SETTING_KEYS.has(key)) return sanitizeDecimalInput(value);
  if (INTEGER_SETTING_KEYS.has(key)) return sanitizeDigits(value);
  if (/fee|price|amount/i.test(key)) return sanitizeDecimalInput(value);
  if (/hours|days|max|count|limit|weeks|minutes/i.test(key)) return sanitizeDigits(value);
  return value;
}

/** Capstone/PDF-aligned help text when DB description is empty or generic. */
const SETTING_HELP = {
  max_daily_patients:
    'Clinic policy: about 8–10 patients per day (system default is 10).',
  pencil_booking_hours:
    'Unpaid online hold length, counted only while the clinic is open (nights and Sunday do not count). Default 4 hours.',
  cancellation_window_hours:
    'Hours before the visit when a late-cancellation fee may apply (PDF: typically 24 hours).',
  no_show_fee: 'Fee in Philippine Peso (₱) applied for no-shows / late cancellations per clinic policy.',
  clinic_open: 'Clinic opening time (24-hour format, e.g. 09:00). Monday–Saturday.',
  clinic_close: 'Clinic closing time (24-hour format, e.g. 18:00).',
  lunch_start: 'Lunch break start — no appointments overlap this window (PDF: 12:00).',
  lunch_end: 'Lunch break end (PDF: 13:00).',
};

function settingLabel(key) {
  if (key === 'sms_enabled') return 'Appointment SMS';
  return key.replace(/_/g, ' ');
}

function isSmsEnabledValue(value) {
  return ['true', '1', 'yes', 'on'].includes(String(value || '').trim().toLowerCase());
}

function settingHelp(setting) {
  const fromDb = (setting.description || '').trim();
  if (fromDb && !/^maximum patients per day$/i.test(fromDb)) {
    return fromDb;
  }
  return SETTING_HELP[setting.key] || fromDb;
}

export default function SystemSettingsPage() {
  const [tab, setTab] = useState('clinic');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [settingsDraft, setSettingsDraft] = useState({});
  const [procForm, setProcForm] = useState(null);
  const [procFormTick, setProcFormTick] = useState(0);
  const procFormRef = useRef(null);
  const [pkgForm, setPkgForm] = useState(null);
  const [emailForm, setEmailForm] = useState({ test_email: '' });
  const { can } = usePermission();

  const settings = useClinicSettings();
  const emailSettings = useEmailSettings();
  const procedures = useStaffProcedures();
  const packages = useStaffProcedurePackages();
  const updateSettings = useUpdateClinicSettings();
  const testEmailSettings = useTestEmailSettings();
  const createProc = useCreateStaffProcedure();
  const updateProc = useUpdateStaffProcedure();
  const deleteProc = useDeleteStaffProcedure();
  const createPkg = useCreateStaffProcedurePackage();
  const updatePkg = useUpdateStaffProcedurePackage();

  const canManage = can('settings.manage');
  const smsSetting = (settings.data || []).find((item) => item.key === 'sms_enabled');
  const smsOn = isSmsEnabledValue(settingsDraft.sms_enabled ?? smsSetting?.value);

  const handleSmsToggle = async (checked) => {
    const value = checked ? 'true' : 'false';
    setError('');
    setSettingsDraft((draft) => ({ ...draft, sms_enabled: value }));
    try {
      await updateSettings.mutateAsync([{ key: 'sms_enabled', value }]);
      setMessage(
        checked
          ? 'Appointment SMS is turned on. Eligible patients will receive text messages for selected appointment events.'
          : 'Appointment SMS is turned off. Patients will still receive in-app notifications and email.',
      );
    } catch (err) {
      setSettingsDraft((draft) => ({ ...draft, sms_enabled: smsSetting?.value ?? 'false' }));
      setError(parseApiError(err));
    }
  };

  const handleSaveSettings = async () => {
    setError('');
    const payload = (settings.data || []).map((s) => ({
      key: s.key,
      value: settingsDraft[s.key] ?? s.value,
    }));
    try {
      await updateSettings.mutateAsync(payload);
      setMessage('Clinic settings saved.');
      setSettingsDraft({});
    } catch (err) {
      setError(parseApiError(err));
    }
  };

  const handleTestEmail = async () => {
    setError('');
    try {
      const res = await testEmailSettings.mutateAsync(
        emailForm.test_email.trim() || emailSettings.data?.smtp_user
      );
      setMessage(res.data.detail || 'Test email sent.');
    } catch (err) {
      setError(parseApiError(err));
    }
  };

  const openProcedureForm = (form) => {
    setProcForm(form);
    setProcFormTick((n) => n + 1);
  };

  useLayoutEffect(() => {
    if (!procFormTick || !procFormRef.current) return undefined;
    procFormRef.current.scrollIntoView({ behavior: 'auto', block: 'start' });
    const nameField = procFormRef.current.querySelector('input');
    nameField?.focus({ preventScroll: true });
    return undefined;
  }, [procFormTick]);

  const handleSaveProcedure = async (e) => {
    e.preventDefault();
    setError('');
    const { slug: _slug, ...payload } = procForm;
    try {
      if (procForm.id) {
        await updateProc.mutateAsync({ id: procForm.id, data: payload });
      } else {
        await createProc.mutateAsync(payload);
      }
      setMessage('Procedure saved.');
      setProcForm(null);
    } catch (err) {
      setError(parseApiError(err));
    }
  };

  const handleDeactivateProcedure = async (procedure) => {
    if (!window.confirm(`Deactivate procedure "${procedure.name}"?`)) return;
    setError('');
    try {
      await updateProc.mutateAsync({ id: procedure.id, data: { is_active: false } });
      setMessage('Procedure deactivated.');
    } catch (err) {
      setError(parseApiError(err));
    }
  };

  const handleReactivateProcedure = async (procedure) => {
    setError('');
    try {
      await updateProc.mutateAsync({ id: procedure.id, data: { is_active: true } });
      setMessage('Procedure reactivated.');
    } catch (err) {
      setError(parseApiError(err));
    }
  };

  const handleRemoveProcedure = async (procedure) => {
    if (!window.confirm(`Remove procedure "${procedure.name}"? This cannot be undone.`)) return;
    setError('');
    try {
      await deleteProc.mutateAsync(procedure.id);
      setMessage('Procedure removed.');
    } catch (err) {
      setError(parseApiError(err));
    }
  };

  const handleSavePackage = async (e) => {
    e.preventDefault();
    setError('');
    const payload = {
      ...pkgForm,
      procedure_ids: (pkgForm.procedure_ids || []).map(Number),
      package_price: pkgForm.package_price,
    };
    try {
      if (pkgForm.id) {
        await updatePkg.mutateAsync({ id: pkgForm.id, data: payload });
      } else {
        await createPkg.mutateAsync(payload);
      }
      setMessage('Package saved.');
      setPkgForm(null);
    } catch (err) {
      setError(parseApiError(err));
    }
  };

  const handleDeactivatePackage = async (pkg) => {
    if (!window.confirm(`Deactivate package "${pkg.name}"?`)) return;
    setError('');
    try {
      await updatePkg.mutateAsync({ id: pkg.id, data: { is_active: false } });
      setMessage('Package deactivated.');
    } catch (err) {
      setError(parseApiError(err));
    }
  };

  const togglePackageProcedure = (procId) => {
    const id = Number(procId);
    setPkgForm((prev) => {
      const ids = prev.procedure_ids || [];
      return {
        ...prev,
        procedure_ids: ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id],
      };
    });
  };

  const procColumns = [
    { key: 'name', label: 'Name' },
    { key: 'category', label: 'Category' },
    { key: 'duration_minutes', label: 'Duration (min)' },
    {
      key: 'price',
      label: 'Price',
      render: (r) =>
        r.initial_payment != null && r.initial_payment !== ''
          ? `${formatPrice(r.price)} · initial ${formatPrice(r.initial_payment)}`
          : formatPrice(r.price),
    },
    {
      key: 'active',
      label: 'Active',
      render: (r) => (r.is_active ? 'Yes' : 'No'),
    },
    ...(canManage
      ? [
          {
            key: 'actions',
            label: '',
            render: (r) => (
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-outline btn-sm" onClick={() => openProcedureForm({ ...r })}>
                  Edit
                </button>
                {r.is_active ? (
                  <button
                    type="button"
                    className="btn-outline btn-sm"
                    onClick={() => handleDeactivateProcedure(r)}
                  >
                    Deactivate
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn-outline btn-sm"
                    onClick={() => handleReactivateProcedure(r)}
                  >
                    Reactivate
                  </button>
                )}
                <button
                  type="button"
                  className="btn-cancel btn-sm"
                  onClick={() => handleRemoveProcedure(r)}
                >
                  Remove
                </button>
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="System Settings" subtitle="Clinic configuration and procedures" />

      {message && <AlertBanner message={message} onDismiss={() => setMessage('')} />}
      <ErrorMessage message={error} />

      <div className="flex flex-wrap gap-2">
        {['clinic', 'backups', 'payment', 'email', 'procedures', 'packages', 'sms'].map((t) => (
          <button
            key={t}
            type="button"
            className={`rounded-lg px-4 py-2 text-sm font-medium capitalize ${
              tab === t ? 'bg-clinic-500 text-white' : 'bg-white text-clinic-body'
            }`}
            onClick={() => {
              setTab(t);
              if (t === 'email' && emailSettings.data && !emailForm.test_email) {
                setEmailForm((f) => ({
                  ...f,
                  test_email: emailSettings.data.smtp_user || '',
                }));
              }
            }}
          >
            {t === 'email' ? 'Email (Gmail)' : t === 'sms' ? 'SMS' : t}
          </button>
        ))}
      </div>

      {tab === 'backups' && (
        <section className="card max-w-2xl space-y-2">
          <h2 className="text-lg font-semibold text-clinic-heading">Database backups</h2>
          <p className="text-sm text-clinic-body">
            Backups run daily on Aiven. PostgreSQL snapshots are created automatically in the Aiven console.
            There is no in-app &quot;Backup now.&quot;
          </p>
          <p className="text-sm text-clinic-subtle">
            Retention and restore are managed in Aiven, on the PostgreSQL service, under Backups.
          </p>
        </section>
      )}

      {tab === 'sms' && (
        <section className="card max-w-2xl space-y-4">
          <h2 className="text-lg font-semibold text-clinic-heading">Appointment SMS</h2>
          <p className="text-sm text-clinic-body">
            When enabled, patients with a Philippine mobile number receive a text for confirmed visits,
            cancellations, waiting-list openings, and 24-hour reminders. In-app notifications and email
            continue whether this setting is on or off.
          </p>
          {smsSetting ? (
            <>
              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  role="switch"
                  aria-label="Appointment SMS"
                  className="h-5 w-9 cursor-pointer appearance-none rounded-full bg-slate-300 transition checked:bg-clinic-500 disabled:cursor-not-allowed disabled:opacity-60"
                  style={{
                    backgroundImage: 'radial-gradient(circle at center, white 38%, transparent 42%)',
                    backgroundSize: '1.15rem 1.15rem',
                    backgroundRepeat: 'no-repeat',
                    backgroundPosition: smsOn ? 'right 2px center' : 'left 2px center',
                  }}
                  checked={Boolean(smsOn)}
                  onChange={(event) => handleSmsToggle(event.target.checked)}
                  disabled={!canManage || updateSettings.isPending}
                />
                <span className="text-sm font-medium text-clinic-heading">
                  {smsOn ? 'On' : 'Off'}
                </span>
              </label>
              <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-clinic-body">
                {smsOn
                  ? 'Appointment SMS is turned on. Eligible patients will receive text messages for selected appointment events.'
                  : 'Appointment SMS is turned off. Patients will still receive in-app notifications and email.'}
              </p>
            </>
          ) : (
            <p className="text-sm text-clinic-subtle">
              The Appointment SMS setting is not available on this server yet.
            </p>
          )}
        </section>
      )}

      {tab === 'payment' && <PaymentSettingsPanel canManage={canManage} />}

      {tab === 'clinic' && (
        <QueryState
          isLoading={settings.isLoading}
          isFetching={settings.isFetching}
          isError={settings.isError}
          error={settings.error}
        >
          <div className="card space-y-4">
            {(settings.data || []).filter((s) => s.key !== 'sms_enabled').map((s) => (
              <label key={s.key} className="label block">
                {settingLabel(s.key)}
                <input
                  className="input max-w-md"
                  type="text"
                  inputMode={settingInputMode(s.key)}
                  value={settingsDraft[s.key] ?? s.value}
                  onKeyDown={(e) => settingKeyDown(s.key, e)}
                  onChange={(e) => setSettingsDraft((d) => ({
                    ...d,
                    [s.key]: sanitizeSettingValue(s.key, e.target.value),
                  }))}
                  disabled={!canManage}
                />
                {settingHelp(s) ? (
                  <span className="mt-1 block text-xs text-clinic-muted">{settingHelp(s)}</span>
                ) : null}
              </label>
            ))}
            {canManage && (
              <button type="button" className="btn-primary btn-sm" onClick={handleSaveSettings} disabled={updateSettings.isPending}>
                <ButtonPending pending={updateSettings.isPending} pendingLabel="Saving…">
                  Save settings
                </ButtonPending>
              </button>
            )}
          </div>
        </QueryState>
      )}

      {tab === 'email' && (
        <QueryState isLoading={emailSettings.isLoading} isError={emailSettings.isError} error={emailSettings.error}>
          <div className="card space-y-4 max-w-lg">
            <p className="text-sm text-clinic-body">
              Email is configured via server environment variables (
              <code className="text-xs">EMAIL_HOST_USER</code>,{' '}
              <code className="text-xs">EMAIL_HOST_PASSWORD</code>). See{' '}
              <code className="text-xs">DEPLOYMENT.md</code> on Render/Vercel.
            </p>
            {emailSettings.data?.smtp_ready ? (
              <p className="text-sm font-medium text-emerald-700">
                SMTP ready — sender: {emailSettings.data.smtp_user || 'configured'}
              </p>
            ) : (
              <p className="text-sm font-medium text-amber-700">
                {emailSettings.data?.setup_hint || 'SMTP is not configured yet.'}
              </p>
            )}
            {canManage && (
              <div className="space-y-3">
                <label className="label">
                  Send test email to
                  <input
                    type="email"
                    className="input"
                    placeholder={emailSettings.data?.smtp_user || 'recipient@example.com'}
                    value={emailForm.test_email}
                    onChange={(e) => setEmailForm((f) => ({ ...f, test_email: e.target.value }))}
                  />
                </label>
                <button
                  type="button"
                  className="btn-outline btn-sm"
                  onClick={handleTestEmail}
                  disabled={testEmailSettings.isPending || !emailSettings.data?.smtp_ready}
                >
                  <ButtonPending
                    pending={testEmailSettings.isPending}
                    pendingLabel="Sending…"
                    tone="outline"
                  >
                    Send test email
                  </ButtonPending>
                </button>
              </div>
            )}
          </div>
        </QueryState>
      )}

      {tab === 'procedures' && (
        <>
          {canManage && (
            <button
              type="button"
              className="btn-primary btn-sm"
              onClick={() =>
                openProcedureForm({
                  name: '',
                  category: 'minor',
                  duration_minutes: 30,
                  price: '0',
                  is_active: true,
                })
              }
            >
              + Add procedure
            </button>
          )}
          {procForm && (
            <form
              id="procedure-form"
              ref={procFormRef}
              onSubmit={handleSaveProcedure}
              className="card grid scroll-mt-24 gap-4 sm:grid-cols-2"
            >
              {['name', 'category', 'duration_minutes', 'price'].map((f) => (
                <label key={f} className="label capitalize">
                  {f.replace('_', ' ')}
                  <input
                    className="input"
                    {...(f === 'duration_minutes'
                      ? integerInputProps()
                      : f === 'price'
                        ? decimalInputProps()
                        : { type: 'text' })}
                    value={procForm[f]}
                    onChange={(e) => {
                      let next = e.target.value;
                      if (f === 'duration_minutes') next = sanitizeDigits(next);
                      if (f === 'price') next = sanitizeDecimalInput(next);
                      setProcForm((p) => ({ ...p, [f]: next }));
                    }}
                    required
                  />
                </label>
              ))}
              <div className="flex gap-2 sm:col-span-2">
                <button type="submit" className="btn-primary btn-sm">Save</button>
                <button type="button" className="btn-ghost btn-sm" onClick={() => setProcForm(null)}>Cancel</button>
              </div>
            </form>
          )}
          <QueryState isLoading={procedures.isLoading} isError={procedures.isError} error={procedures.error}>
            <DataTable
              columns={procColumns}
              rows={procedures.data || []}
              renderMobileCard={(r) => (
                <ProcedureCard
                  procedure={r}
                  canManage={canManage}
                  onEdit={(row) => openProcedureForm({ ...row })}
                  onDeactivate={handleDeactivateProcedure}
                  onReactivate={handleReactivateProcedure}
                  onRemove={handleRemoveProcedure}
                />
              )}
            />
          </QueryState>
        </>
      )}

      {tab === 'packages' && (
        <>
          {canManage && (
            <button
              type="button"
              className="btn-primary btn-sm"
              onClick={() =>
                setPkgForm({
                  name: '',
                  slug: '',
                  description: '',
                  package_price: '0',
                  procedure_ids: [],
                  is_active: true,
                })
              }
            >
              + Add package
            </button>
          )}
          {pkgForm && (
            <form onSubmit={handleSavePackage} className="card space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                {['name', 'slug', 'package_price'].map((f) => (
                  <label key={f} className="label capitalize">
                    {f.replace('_', ' ')}
                    <input
                      className="input"
                      {...(f === 'package_price' ? decimalInputProps() : { type: 'text' })}
                      value={pkgForm[f]}
                      onChange={(e) => {
                        const next = f === 'package_price'
                          ? sanitizeDecimalInput(e.target.value)
                          : e.target.value;
                        setPkgForm((p) => ({ ...p, [f]: next }));
                      }}
                      required={f !== 'slug'}
                    />
                  </label>
                ))}
                <label className="label sm:col-span-2">
                  Description
                  <textarea
                    className="input"
                    value={pkgForm.description}
                    onChange={(e) => setPkgForm((p) => ({ ...p, description: e.target.value }))}
                    rows={2}
                  />
                </label>
              </div>
              <div>
                <p className="mb-2 text-sm font-medium text-clinic-body">Included procedures</p>
                <div className="flex flex-wrap gap-2">
                  {(procedures.data || [])
                    .filter((p) => p.is_active)
                    .map((proc) => {
                      const selected = (pkgForm.procedure_ids || []).includes(Number(proc.id));
                      return (
                        <button
                          key={proc.id}
                          type="button"
                          className={`rounded-lg border px-3 py-1 text-sm ${
                            selected
                              ? 'border-violet-500 bg-violet-50 text-violet-900'
                              : 'border-slate-200 bg-white'
                          }`}
                          onClick={() => togglePackageProcedure(proc.id)}
                        >
                          {selected ? '✓' : '+'} {proc.name}
                        </button>
                      );
                    })}
                </div>
              </div>
              <div className="flex gap-2">
                <button type="submit" className="btn-primary btn-sm">Save</button>
                <button type="button" className="btn-ghost btn-sm" onClick={() => setPkgForm(null)}>
                  Cancel
                </button>
              </div>
            </form>
          )}
          <QueryState isLoading={packages.isLoading} isError={packages.isError} error={packages.error}>
            <DataTable
              columns={[
                { key: 'name', label: 'Name' },
                {
                  key: 'procedures',
                  label: 'Procedures',
                  render: (r) => (r.procedures || []).map((p) => p.name).join(', ') || '—',
                },
                { key: 'duration', label: 'Duration (min)', render: (r) => r.total_duration_minutes },
                { key: 'price', label: 'Package price', render: (r) => formatPrice(r.package_price) },
                { key: 'active', label: 'Active', render: (r) => (r.is_active ? 'Yes' : 'No') },
                ...(canManage
                  ? [
                      {
                        key: 'actions',
                        label: '',
                        render: (r) => (
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              className="btn-outline btn-sm"
                              onClick={() =>
                                setPkgForm({
                                  ...r,
                                  procedure_ids: (r.procedures || []).map((p) => p.id),
                                })
                              }
                            >
                              Edit
                            </button>
                            {r.is_active && (
                              <button
                                type="button"
                                className="btn-danger btn-sm"
                                onClick={() => handleDeactivatePackage(r)}
                              >
                                Deactivate
                              </button>
                            )}
                          </div>
                        ),
                      },
                    ]
                  : []),
              ]}
              rows={packages.data || []}
              emptyMessage="No packages defined."
              renderMobileCard={(r) => (
                <PackageCard
                  package={r}
                  canManage={canManage}
                  onEdit={(pkg) =>
                    setPkgForm({
                      ...pkg,
                      procedure_ids: (pkg.procedures || []).map((p) => p.id),
                    })
                  }
                  onDeactivate={handleDeactivatePackage}
                />
              )}
            />
          </QueryState>
        </>
      )}
    </div>
  );
}
