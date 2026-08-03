function Bone({ className = '' }) {
  return <div className={`animate-pulse rounded-xl bg-slate-200/80 ${className}`} />;
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-5 sm:space-y-6 lg:space-y-8">
      <div>
        <Bone className="mb-3 h-4 w-16" />
        <Bone className="mb-3 h-5 w-28" />
        <Bone className="h-44 w-full sm:h-52" />
      </div>
      <div>
        <Bone className="mb-3 h-4 w-16" />
        <Bone className="mb-3 h-5 w-28" />
        <div className="patient-dashboard__glance">
          <Bone className="h-28 w-full" />
          <Bone className="h-28 w-full" />
        </div>
      </div>
      <div>
        <Bone className="mb-3 h-5 w-20" />
        <div className="quick-action-grid quick-action-grid--four">
          {Array.from({ length: 4 }).map((_, i) => (
            <Bone key={i} className="h-[4.5rem] w-full sm:h-20" />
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
