import { Link } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader';
import QueryState from '../../components/common/QueryState';
import { useAuth } from '../../hooks/useAuth';
import { usePermission } from '../../hooks/usePermission';
import { useStaffPaths } from '../../hooks/useStaffPaths';
import { useDashboardStats } from '../../hooks/useReports';
import { useStaffSchedule, useStaffWaitingList } from '../../hooks/useStaffAppointments';
import { RECEPTIONIST_NAV_ITEMS } from '../../utils/constants';
import { toApiDate } from '../../utils/clinicDates';
import { formatPrice, unwrapList } from '../../utils/formatters';

function QuickActionCard({ title, value, subtitle, to, tone = 'default' }) {
  const valueClass =
    tone === 'warning'
      ? 'text-amber-600'
      : tone === 'danger'
        ? 'text-red-600'
        : 'text-clinic-700';

  return (
    <Link to={to} className="card block transition-shadow hover:shadow-md">
      <p className="text-sm text-clinic-subtle">{title}</p>
      <p className={`mt-1 text-3xl font-bold ${valueClass}`}>{value}</p>
      {subtitle && <p className="mt-1 text-sm text-clinic-500">{subtitle}</p>}
      <p className="mt-2 text-sm text-clinic-500">Open →</p>
    </Link>
  );
}

export default function StaffDashboardPage() {
  const { user } = useAuth();
  const { can, hasRole } = usePermission();
  const { path } = useStaffPaths();
  const today = toApiDate(new Date());

  const schedule = useStaffSchedule(can('appointments.view') ? today : null);
  const waitingList = useStaffWaitingList({});
  const stats = useDashboardStats(can('reports.view'));
  const waitingEntries = unwrapList(waitingList.data);

  const quickLinks = RECEPTIONIST_NAV_ITEMS.filter((item) => {
    if (item.path === '/dashboard') return false;
    if (item.role && !hasRole(item.role)) return false;
    if (item.permission && !can(item.permission)) return false;
    return true;
  });

  const todayCount = schedule.data?.appointments?.length ?? null;
  const waitingCount = can('appointments.view') ? waitingEntries.length : null;
  const statsData = stats.data;

  return (
    <div>
      <PageHeader
        title={`Welcome, ${user?.first_name || user?.email}`}
        subtitle={`Roles: ${user?.role_slugs?.join(', ') || '—'}`}
      />

      {can('appointments.view') && (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="card">
            <p className="text-sm text-clinic-subtle">Today&apos;s appointments</p>
            <QueryState isLoading={schedule.isLoading} skeleton={<div className="mt-2 h-8 w-12 animate-pulse rounded bg-slate-200" />}>
              <p className="mt-1 text-3xl font-bold text-clinic-700">{todayCount}</p>
            </QueryState>
            <Link to={path('/schedule')} className="mt-2 inline-block text-sm text-clinic-500 hover:text-clinic-700">
              View schedule →
            </Link>
          </div>
          <div className="card">
            <p className="text-sm text-clinic-subtle">Waiting list</p>
            <QueryState isLoading={waitingList.isLoading} skeleton={<div className="mt-2 h-8 w-12 animate-pulse rounded bg-slate-200" />}>
              <p className="mt-1 text-3xl font-bold text-amber-600">{waitingCount}</p>
            </QueryState>
            <Link to={path('/waiting-list')} className="mt-2 inline-block text-sm text-clinic-500 hover:text-clinic-700">
              Manage waiting list →
            </Link>
          </div>
          {can('appointments.create') && (
            <Link to={path('/appointments/book')} className="card transition-shadow hover:shadow-md">
              <p className="font-semibold text-clinic-heading">Book appointment</p>
              <p className="mt-1 text-sm text-clinic-500">Schedule for a patient →</p>
            </Link>
          )}
        </div>
      )}

      {can('reports.view') && (
        <section className="mb-6 space-y-3">
          <h2 className="text-lg font-semibold text-clinic-heading">Needs attention</h2>
          <QueryState
            isLoading={stats.isLoading}
            skeleton={
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="card h-28 animate-pulse bg-slate-100" />
                ))}
              </div>
            }
          >
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {can('billing.verify') && (
                <QuickActionCard
                  title="Pending GCash verifications"
                  value={statsData?.pending_payment_verifications ?? 0}
                  subtitle="Review payment proofs"
                  to={path('/payment-verifications')}
                  tone={(statsData?.pending_payment_verifications ?? 0) > 0 ? 'warning' : 'default'}
                />
              )}
              {can('billing.view') && (
                <QuickActionCard
                  title="Outstanding bills"
                  value={statsData?.outstanding_records ?? 0}
                  subtitle={
                    statsData?.outstanding_balance
                      ? `${formatPrice(statsData.outstanding_balance)} total`
                      : 'Unpaid or partial'
                  }
                  to={`${path('/billing')}?payment_status=unpaid`}
                  tone={(statsData?.outstanding_records ?? 0) > 0 ? 'warning' : 'default'}
                />
              )}
              {can('appointments.view') && (
                <QuickActionCard
                  title="Pencil (temporary)"
                  value={statsData?.pencil_booked ?? 0}
                  subtitle="Awaiting payment"
                  to={`${path('/appointments')}?status=pencil_booked`}
                  tone={(statsData?.pencil_booked ?? 0) > 0 ? 'warning' : 'default'}
                />
              )}
              {can('billing.view') && (
                <QuickActionCard
                  title="Braces down payments"
                  value={statsData?.pending_down_payments ?? 0}
                  subtitle="Pending approval"
                  to={path('/braces-approvals')}
                  tone={(statsData?.pending_down_payments ?? 0) > 0 ? 'warning' : 'default'}
                />
              )}
            </div>
          </QueryState>
        </section>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {quickLinks.map((item) => (
          <Link
            key={item.path}
            to={path(item.path)}
            className="card transition-shadow hover:shadow-md"
          >
            <h3 className="font-semibold text-clinic-heading">{item.label}</h3>
            <p className="mt-1 text-sm text-clinic-500">Open →</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
