import { useState } from 'react';
import { formatDuration, formatPrice } from '../../utils/formatters';
import { procedureSelectionError } from '../../utils/procedureLimits';

export default function ProcedureSelector({ procedures, selected, onToggle }) {
  const [selectionError, setSelectionError] = useState('');
  const selectedList = procedures.filter((p) => selected.includes(Number(p.id)));
  const chargedPrice = (proc) =>
    proc.initial_payment != null && proc.initial_payment !== ''
      ? Number(proc.initial_payment)
      : Number(proc.price);
  const totalDuration = selectedList.reduce((sum, p) => sum + p.duration_minutes, 0);
  const totalPrice = selectedList.reduce((sum, p) => sum + chargedPrice(p), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3">
        {procedures.map((proc) => {
          const isSelected = selected.includes(Number(proc.id));
          return (
            <button
              key={proc.id}
              type="button"
              className={`flex w-full items-start justify-between gap-4 rounded-lg border px-3 py-2 text-sm transition-colors ${
                isSelected
                  ? 'border-clinic-500 bg-clinic-50 text-clinic-heading'
                  : 'border-slate-200 bg-white text-clinic-body hover:border-clinic-300'
              }`}
              onClick={() => {
                if (isSelected) {
                  setSelectionError('');
                  onToggle(proc.id);
                  return;
                }
                const nextList = [...selectedList, proc];
                const error = procedureSelectionError(nextList);
                if (error) {
                  setSelectionError(error);
                  return;
                }
                setSelectionError('');
                onToggle(proc.id);
              }}
            >
              <span className="min-w-0 flex-1 whitespace-normal break-words text-left">
                {isSelected ? '✓' : '+'} {proc.name}
              </span>
              <span className="shrink-0 text-right text-clinic-subtle">
                {formatDuration(proc.duration_minutes)} · {formatPrice(proc.price)}
                {proc.initial_payment != null && proc.initial_payment !== ''
                  ? ` · initial ${formatPrice(proc.initial_payment)}`
                  : ''}
              </span>
            </button>
          );
        })}
      </div>
      {selectionError ? (
        <p className="text-sm text-red-700" role="alert">
          {selectionError}
        </p>
      ) : null}

      <div className="proc-summary rounded-lg bg-slate-50 p-4">
        {selectedList.length === 0 ? (
          <p className="text-sm text-clinic-subtle">No procedures selected yet.</p>
        ) : (
          <>
            <ul className="space-y-1 text-sm text-clinic-body">
              {selectedList.map((p) => (
                <li key={p.id}>
                  {p.name} — {formatDuration(p.duration_minutes)} / {formatPrice(p.price)}
                  {p.initial_payment != null && p.initial_payment !== ''
                    ? ` · initial payment ${formatPrice(p.initial_payment)}`
                    : ''}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-clinic-body">
              Total duration: <strong>{formatDuration(totalDuration)}</strong> · Total cost:{' '}
              <strong>{formatPrice(totalPrice)}</strong>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
