function Bone({ className = '' }) {
  return <div className={`animate-pulse rounded-xl bg-slate-200/80 ${className}`} />;
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-4 sm:space-y-5 md:space-y-6">
      <div className="patient-dashboard__stats">
        <Bone className="h-20 sm:h-24" />
        <Bone className="h-20 sm:h-24" />
        <Bone className="col-span-2 h-20 sm:col-span-1 sm:h-24" />
      </div>
      <div className="patient-dashboard__main">
        <Bone className="h-44 md:col-span-3 sm:h-48" />
        <div className="space-y-4 md:col-span-2">
          <Bone className="h-24 sm:h-28" />
          <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
            <Bone className="h-16 sm:h-20" />
            <Bone className="h-16 sm:h-20" />
            <Bone className="h-16 sm:h-20" />
            <Bone className="h-16 sm:h-20" />
          </div>
        </div>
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
