export default function StatsCard({
  label,
  value,
  subtext,
  accent = 'sky',
  highlight = false,
  className = '',
}) {
  const valueColors = {
    sky: 'text-clinic-700',
    emerald: 'text-emerald-700',
    amber: 'stat-card__value--due',
  };

  const cardHighlight = {
    sky: 'border-clinic-100',
    emerald: 'border-emerald-200/80 bg-emerald-50/50',
    amber: 'stat-card--due',
  };

  const subtextColors = {
    sky: 'text-clinic-subtle',
    emerald: 'text-emerald-800/90',
    amber: 'stat-card__subtext--due',
  };

  return (
    <div
      className={`stat-card ${highlight ? cardHighlight[accent] || cardHighlight.sky : ''} ${className}`}
    >
      <p className="stat-card__label">{label}</p>
      <p className={`stat-card__value ${valueColors[accent] || valueColors.sky}`}>{value}</p>
      {subtext && (
        <p className={`stat-card__subtext ${subtextColors[accent] || subtextColors.sky}`}>
          {subtext}
        </p>
      )}
    </div>
  );
}
