function Bone({ className = '' }) {
  return <div className={`animate-pulse rounded-xl bg-slate-200/80 ${className}`} />;
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-5 sm:space-y-6 lg:space-y-8">
      <div className="patient-dashboard__primary">
        <div className="min-w-0 lg:col-span-3">
          <Bone className="mb-2 h-3 w-20" />
          <Bone className="mb-3 h-5 w-36" />
          <Bone className="h-40 w-full sm:h-48" />
        </div>
        <div className="min-w-0 lg:col-span-2">
          <Bone className="mb-2 h-3 w-16" />
          <Bone className="mb-3 h-5 w-24" />
          <Bone className="h-28 w-full sm:h-32" />
        </div>
      </div>
      <div>
        <Bone className="mb-2 h-3 w-16" />
        <Bone className="mb-2 h-5 w-48" />
        <Bone className="mb-4 h-8 w-full max-w-md" />
        <div className="patient-explore">
          {Array.from({ length: 5 }).map((_, i) => (
            <Bone key={i} className="h-[4.75rem] w-full sm:h-[5.25rem]" />
          ))}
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
