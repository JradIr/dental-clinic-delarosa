import { useEffect, useState } from 'react';
import {
  APPLIANCE_OPTIONS,
  LEGEND_CODES,
  OCCLUSION_OPTIONS,
  PERIODONTAL_OPTIONS,
  PERMANENT_TEETH,
  PRIMARY_TEETH,
  TMD_OPTIONS,
  TOOTH_LEGEND,
} from '../../config/patientIntake';
import QueryState from '../common/QueryState';
import { useDentalChart, useUpdateDentalChart } from '../../hooks/useDentalChart';
import { parseApiError } from '../../utils/formatters';

function ToothRow({ label, teeth, markings, onChange, readOnly }) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-medium uppercase text-clinic-muted">{label}</p>
      <div className="flex flex-wrap gap-1">
        {teeth.map((tooth) => (
          <div key={tooth} className="flex flex-col items-center gap-1">
            <span className="text-[10px] text-clinic-subtle">{tooth}</span>
            {readOnly ? (
              <span className="clinical-muted-surface flex h-8 w-10 items-center justify-center rounded border text-xs font-medium">
                {markings[tooth] || '—'}
              </span>
            ) : (
              <select
                className="input h-8 w-14 px-1 py-0 text-xs"
                value={markings[tooth] || ''}
                onChange={(e) => onChange(tooth, e.target.value)}
              >
                <option value="">—</option>
                {LEGEND_CODES.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function ScreeningGroup({ title, options, values, onToggle, readOnly }) {
  return (
    <div>
      <p className="mb-2 text-sm font-semibold text-clinic-heading">{title}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => (
          <label key={opt.key} className="clinical-muted-surface flex items-center gap-1 rounded-lg px-2 py-1 text-sm">
            <input
              type="checkbox"
              disabled={readOnly}
              checked={Boolean(values?.[opt.key])}
              onChange={() => onToggle(opt.key)}
            />
            {opt.label}
          </label>
        ))}
      </div>
    </div>
  );
}

const EMPTY_CHART = {
  tooth_markings: {},
  periodontal: {},
  occlusion: {},
  appliances: {},
  tmd: {},
};

function chartSnapshot(chartData) {
  const source = chartData || EMPTY_CHART;
  return JSON.stringify({
    tooth_markings: source.tooth_markings || {},
    periodontal: source.periodontal || {},
    occlusion: source.occlusion || {},
    appliances: source.appliances || {},
    tmd: source.tmd || {},
  });
}

export default function DentalChartPanel({ patientId, canEdit, onMessage, onError, onDirtyChange }) {
  const chart = useDentalChart(patientId);
  const updateChart = useUpdateDentalChart(patientId);
  const [draft, setDraft] = useState(null);
  const dirty = Boolean(draft) && chartSnapshot(draft) !== chartSnapshot(chart.data);

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);

  const setMarking = (tooth, code) => {
    setDraft((prev) => {
      const base = prev || chart.data || EMPTY_CHART;
      return {
        ...base,
        tooth_markings: { ...base.tooth_markings, [tooth]: code },
      };
    });
  };

  const toggleScreen = (group, key) => {
    setDraft((prev) => {
      const base = prev || chart.data || EMPTY_CHART;
      const current = { ...(base[group] || {}) };
      current[key] = !current[key];
      return { ...base, [group]: current };
    });
  };

  const handleSave = async () => {
    if (!draft || !dirty) return;
    try {
      await updateChart.mutateAsync(draft);
      setDraft(null);
      onMessage?.('Dental chart saved.');
    } catch (err) {
      onError?.(parseApiError(err));
    }
  };

  return (
    <QueryState
      isLoading={chart.isLoading}
      isError={chart.isError}
      error={chart.error}
      onRetry={() => chart.refetch()}
    >
      {(() => {
        const data = draft || chart.data || EMPTY_CHART;
        return (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-semibold text-clinic-heading">Dental record chart</h4>
              {canEdit && dirty && (
                <button
                  type="button"
                  className="btn-primary btn-sm"
                  disabled={updateChart.isPending}
                  onClick={handleSave}
                >
                  Save chart
                </button>
              )}
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="clinical-muted-surface space-y-3 rounded-lg border p-3">
                <p className="text-sm font-medium text-clinic-heading">Permanent teeth</p>
                <ToothRow label="Upper right" teeth={PERMANENT_TEETH.upper_right} markings={data.tooth_markings} onChange={setMarking} readOnly={!canEdit} />
                <ToothRow label="Upper left" teeth={PERMANENT_TEETH.upper_left} markings={data.tooth_markings} onChange={setMarking} readOnly={!canEdit} />
                <ToothRow label="Lower left" teeth={PERMANENT_TEETH.lower_left} markings={data.tooth_markings} onChange={setMarking} readOnly={!canEdit} />
                <ToothRow label="Lower right" teeth={PERMANENT_TEETH.lower_right} markings={data.tooth_markings} onChange={setMarking} readOnly={!canEdit} />
              </div>
              <div className="clinical-muted-surface space-y-3 rounded-lg border p-3">
                <p className="text-sm font-medium text-clinic-heading">Primary (temporary) teeth</p>
                <ToothRow label="Upper right" teeth={PRIMARY_TEETH.upper_right} markings={data.tooth_markings} onChange={setMarking} readOnly={!canEdit} />
                <ToothRow label="Upper left" teeth={PRIMARY_TEETH.upper_left} markings={data.tooth_markings} onChange={setMarking} readOnly={!canEdit} />
                <ToothRow label="Lower left" teeth={PRIMARY_TEETH.lower_left} markings={data.tooth_markings} onChange={setMarking} readOnly={!canEdit} />
                <ToothRow label="Lower right" teeth={PRIMARY_TEETH.lower_right} markings={data.tooth_markings} onChange={setMarking} readOnly={!canEdit} />
              </div>
            </div>

            <details className="clinical-muted-surface rounded-lg border p-3">
              <summary className="cursor-pointer text-sm font-semibold text-clinic-heading">Legend</summary>
              <dl className="mt-3 grid gap-1 text-xs sm:grid-cols-2 lg:grid-cols-3">
                {Object.entries(TOOTH_LEGEND).map(([code, label]) => (
                  <div key={code} className="flex gap-2">
                    <dt className="font-bold text-clinic-heading">{code}</dt>
                    <dd className="text-clinic-body">{label}</dd>
                  </div>
                ))}
              </dl>
            </details>

            <div className="grid gap-4 sm:grid-cols-2">
              <ScreeningGroup title="Periodontal screening" options={PERIODONTAL_OPTIONS} values={data.periodontal} onToggle={(k) => toggleScreen('periodontal', k)} readOnly={!canEdit} />
              <ScreeningGroup title="Occlusion" options={OCCLUSION_OPTIONS} values={data.occlusion} onToggle={(k) => toggleScreen('occlusion', k)} readOnly={!canEdit} />
              <ScreeningGroup title="Appliances" options={APPLIANCE_OPTIONS} values={data.appliances} onToggle={(k) => toggleScreen('appliances', k)} readOnly={!canEdit} />
              <ScreeningGroup title="TMD" options={TMD_OPTIONS} values={data.tmd} onToggle={(k) => toggleScreen('tmd', k)} readOnly={!canEdit} />
            </div>
          </div>
        );
      })()}
    </QueryState>
  );
}
