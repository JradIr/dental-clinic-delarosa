function Bone({ className = '' }) {
  return <div className={`animate-pulse rounded-xl bg-slate-200/80 ${className}`} />;
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-5 sm:space-y-6">
      <Bone className="h-12 w-full" />
      <div className="dash-stats">
        <Bone className="h-[4.5rem] w-full" />
        <Bone className="h-[4.5rem] w-full" />
        <Bone className="h-[4.5rem] w-full" />
      </div>
      <div className="dash-quick">
        {Array.from({ length: 5 }).map((_, i) => (
          <Bone key={i} className="h-16 w-full sm:h-[4.25rem]" />
        ))}
      </div>
      <div className="patient-dashboard__primary">
        <div className="min-w-0 lg:col-span-3">
          <Bone className="mb-2 h-3 w-20" />
          <Bone className="mb-2 h-5 w-36" />
          <Bone className="mb-3 h-4 w-40" />
          <Bone className="h-40 w-full sm:h-48" />
          <Bone className="mt-4 h-20 w-full" />
        </div>
        <div className="min-w-0 lg:col-span-2">
          <Bone className="mb-2 h-3 w-16" />
          <Bone className="mb-3 h-5 w-24" />
          <Bone className="h-28 w-full sm:h-32" />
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
