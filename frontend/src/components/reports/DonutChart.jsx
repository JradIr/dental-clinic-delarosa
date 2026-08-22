export default function DonutChart({ segments = [], size = 188, thickness = 26 }) {
  const items = segments.filter((seg) => Number(seg.value) > 0);
  const total = items.reduce((sum, seg) => sum + Number(seg.value || 0), 0);

  if (!total) {
    return <p className="py-10 text-center text-sm text-clinic-subtle">No appointments this month.</p>;
  }

  const radius = (size - thickness) / 2;
  const center = size / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:justify-center sm:gap-8">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="h-44 w-44 shrink-0"
        role="img"
        aria-label="Appointment status distribution"
      >
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="color-mix(in srgb, var(--portal-accent) 12%, transparent)"
          strokeWidth={thickness}
        />
        <g transform={`rotate(-90 ${center} ${center})`}>
          {items.map((seg) => {
            const dash = (Number(seg.value) / total) * circumference;
            const circle = (
              <circle
                key={seg.label}
                cx={center}
                cy={center}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={thickness}
                strokeDasharray={`${dash} ${circumference - dash}`}
                strokeDashoffset={-offset}
              />
            );
            offset += dash;
            return circle;
          })}
        </g>
      </svg>
      <ul className="w-full min-w-0 space-y-2.5">
        {items.map((seg) => (
          <li key={seg.label} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2 text-clinic-body">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ background: seg.color }}
                aria-hidden
              />
              <span className="truncate">{seg.label}</span>
            </span>
            <span className="shrink-0 font-semibold text-clinic-heading">{seg.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
