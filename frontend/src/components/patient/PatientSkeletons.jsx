function Bone({ className = '' }) {
  return <div className={`animate-pulse rounded-xl bg-slate-200/80 ${className}`} />;
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-5 sm:space-y-6 lg:space-y-8">
      <div className="patient-dashboard__stats">
        <Bone className="h-24 w-full" />
        <Bone className="h-24 w-full" />
        <Bone className="col-span-2 h-24 w-full sm:col-span-1" />
      </div>
      <div>
        <Bone className="mb-3 h-5 w-28" />
        <div className="quick-action-grid">
          {Array.from({ length: 6 }).map((_, i) => (
            <Bone key={i} className="h-[4.5rem] w-full sm:h-20" />
          ))}
        </div>
      </div>
      <div className="patient-dashboard__content">
        <Bone className="h-44 w-full lg:h-52" />
        <Bone className="h-36 w-full lg:h-52" />
      </div>
    </div>
  );
}

export function CardListSkeleton({ count = 3 }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, i) => (
        <Bone key={i} className="h-28" />
      ))}
    </div>
  );
}

export function CalendarSkeleton() {
  return (
    <div className="space-y-4">
      <Bone className="h-80" />
      <Bone className="h-24" />
    </div>
  );
}

export function TableSkeleton() {
  return <Bone className="hidden h-64 md:block" />;
}

export function FormSkeleton() {
  return (
    <div className="space-y-6">
      <Bone className="h-48" />
      <Bone className="h-96" />
    </div>
  );
}

export function ProfileSkeleton() {
  return (
    <div className="mx-auto max-w-lg space-y-6">
      <Bone className="h-64" />
      <Bone className="h-56" />
    </div>
  );
}
