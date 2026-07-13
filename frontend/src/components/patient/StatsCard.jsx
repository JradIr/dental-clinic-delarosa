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
    amber: 'text-amber-800',
  };

  const cardHighlight = {
    sky: 'border-clinic-100',
    emerald: 'border-emerald-200/80 bg-emerald-50/50',
    amber: 'border-amber-300 bg-amber-50/70',
  };

  const subtextColors = {
    sky: 'text-clinic-subtle',
    emerald: 'text-emerald-800/90',
    amber: 'text-amber-900/90',
  };

  return (
    <div
      className={`stat-card ${highlight ? cardHighlight[accent] || cardHighlight.sky : ''} ${className}`}
    >
      <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-clinic-subtle sm:text-[11px]">
        {label}
      </p>
      <p
        className={`mt-1 break-words text-lg font-bold tracking-tight sm:mt-1.5 sm:text-xl md:text-2xl ${
          valueColors[accent] || valueColors.sky
        }`}
      >
        {value}
      </p>
      {subtext && (
        <p
          className={`mt-0.5 line-clamp-2 text-[11px] leading-snug sm:mt-1 sm:text-xs ${
            subtextColors[accent] || subtextColors.sky
          }`}
        >
          {subtext}
        </p>
      )}
    </div>
  );
}
