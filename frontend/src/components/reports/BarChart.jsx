import { formatDate, formatPrice } from '../../utils/formatters';

function defaultFormatValue(value, valueKey) {
  if (valueKey === 'revenue') return formatPrice(value);
  return String(value);
}

function niceMax(value) {
  const n = Math.max(Number(value) || 0, 1);
  const exp = 10 ** Math.floor(Math.log10(n));
  return Math.ceil(n / exp) * exp;
}

function formatAxisValue(value, valueKey) {
  const n = Number(value) || 0;
  if (valueKey !== 'revenue') return String(Math.round(n));
  if (n >= 1000) {
    const compact = n / 1000;
    return `₱${compact.toLocaleString('en-PH', { maximumFractionDigits: compact >= 10 ? 0 : 1 })}k`;
  }
  return formatPrice(n);
}

export default function BarChart({
  data,
  valueKey,
  labelKey = 'date',
  formatValue,
  showAxis = false,
  alternateColors = false,
}) {
  if (!data?.length) return null;

  const rawMax = Math.max(...data.map((d) => Number(d[valueKey] || 0)), 1);
  const max = showAxis ? niceMax(rawMax) : rawMax;
  const format = formatValue || ((value) => defaultFormatValue(value, valueKey));
  const ticks = [1, 0.75, 0.5, 0.25, 0];

  return (
    <div className="space-y-3">
    <div className="overflow-x-auto min-w-0 [-webkit-overflow-scrolling:touch]">
        <div className={`flex gap-2 ${showAxis ? 'min-h-52' : ''}`}>
          {showAxis && (
            <div className="flex h-48 shrink-0 flex-col justify-between py-1 text-[10px] tabular-nums text-clinic-muted">
              {ticks.map((tick) => (
                <span key={tick}>{formatAxisValue(max * tick, valueKey)}</span>
              ))}
            </div>
          )}
          <div
            className={`flex flex-1 items-end gap-1.5 pb-1 ${showAxis ? 'h-48' : 'h-44'}`}
            style={{ minWidth: `max(100%, ${data.length * 1.65}rem)` }}
          >
            {data.map((row, index) => {
              const val = Number(row[valueKey] || 0);
              const height = `${Math.max(val > 0 ? 6 : 3, (val / max) * 100)}%`;
              const label = row[labelKey];
              const shortLabel = label?.slice(8) || label?.slice(5) || '';
              const tooltip = `${label}: ${format(val)}`;
              const fill =
                alternateColors && index % 2 === 1
                  ? 'color-mix(in srgb, var(--portal-accent) 42%, #fb923c)'
                  : 'var(--portal-accent)';

              return (
                <div
                  key={label}
                  className="flex h-full min-w-6 flex-1 flex-col items-center justify-end gap-1"
                  title={tooltip}
                >
                  <div
                    className="w-full max-w-8 rounded-t-sm transition-all"
                    style={{ height, background: fill }}
                    aria-label={tooltip}
                  />
                  <span className="hidden w-full truncate text-center text-[10px] text-clinic-muted md:block">
                    {shortLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {!showAxis && (
        <ul className="space-y-1.5 md:hidden">
          {data.map((row) => {
            const val = Number(row[valueKey] || 0);
            const label = row[labelKey];
            return (
              <li
                key={label}
                className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2 text-xs"
              >
                <span className="text-clinic-body">{formatDate(label)}</span>
                <span className="shrink-0 font-semibold text-clinic-heading">{format(val)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
