import { Link } from 'react-router-dom';
import QueryState from '../common/QueryState';

const VALUE_TONES = {
  default: 'text-clinic-heading',
  warning: 'text-amber-600',
  danger: 'text-red-600',
  success: 'text-emerald-700',
};

export default function StaffMetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  to,
  progress,
  loading = false,
  tone = 'default',
}) {
  const inner = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium leading-snug text-clinic-subtle">{title}</p>
        {Icon && (
          <Icon className="mt-0.5 h-[18px] w-[18px] shrink-0 text-clinic-muted" aria-hidden />
        )}
      </div>
      <QueryState
        isLoading={loading}
        skeleton={<div className="mt-3 h-8 w-20 animate-pulse rounded bg-slate-200/70" />}
      >
        <p className={`staff-metric-card__value mt-3 ${VALUE_TONES[tone] || VALUE_TONES.default}`}>
          {value ?? '—'}
        </p>
        {subtitle && <p className="mt-2 text-xs leading-snug text-clinic-muted">{subtitle}</p>}
        {typeof progress === 'number' && (
          <div className="mt-3 h-1 overflow-hidden rounded-full bg-slate-200/70">
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.min(100, Math.max(0, progress))}%`,
                background: tone === 'danger' ? 'rgb(239 68 68)' : 'var(--portal-accent)',
              }}
            />
          </div>
        )}
      </QueryState>
    </>
  );

  const className = 'card staff-metric-card block !p-4';
  if (to) {
    return (
      <Link to={to} className={className}>
        {inner}
      </Link>
    );
  }
  return <div className={className}>{inner}</div>;
}

export function metricProgress(part, whole) {
  const total = Number(whole) || 0;
  const value = Number(part) || 0;
  if (total <= 0) return value > 0 ? 100 : 0;
  return Math.min(100, Math.round((value / total) * 100));
}
