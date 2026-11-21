import {
  FiAlertCircle,
  FiCalendar,
  FiClock,
  FiCreditCard,
  FiDollarSign,
  FiEdit3,
  FiShield,
  FiTrendingUp,
} from 'react-icons/fi';
import PageHeader from '../../components/common/PageHeader';
import StaffMetricCard, { metricProgress } from '../../components/staff/StaffMetricCard';
import { useAuth } from '../../hooks/useAuth';
import { usePermission } from '../../hooks/usePermission';
import { useStaffPaths } from '../../hooks/useStaffPaths';
import { useDashboardStats } from '../../hooks/useReports';
import { useStaffSchedule, useStaffWaitingList } from '../../hooks/useStaffAppointments';
import { toApiDate } from '../../utils/clinicDates';
import { formatPrice, unwrapList } from '../../utils/formatters';

export default function StaffDashboardPage() {
  const { user } = useAuth();
  const { can } = usePermission();
  const { path } = useStaffPaths();
  const today = toApiDate(new Date());

  const schedule = useStaffSchedule(can('appointments.view') ? today : null);
  const waitingList = useStaffWaitingList({});
  const stats = useDashboardStats(can('reports.view'));
  const waitingEntries = unwrapList(waitingList.data);
  const statsData = stats.data;

  const todayCount = schedule.data?.appointments?.length ?? statsData?.today_appointments;
  const waitingCount = can('appointments.view') ? waitingEntries.length : statsData?.waiting_list_count;
  const loading = schedule.isLoading || waitingList.isLoading || stats.isLoading;

  const cards = [
    can('appointments.view') && {
      title: "Today's appointments",
      value: todayCount,
      subtitle: "On today's clinic schedule",
      icon: FiCalendar,
      to: path('/schedule'),
    },
    can('appointments.view') && {
      title: 'Waiting list',
      value: waitingCount,
      subtitle: 'Patients in the queue',
      icon: FiClock,
      to: path('/waiting-list'),
      tone: (waitingCount || 0) > 0 ? 'warning' : 'default',
    },
    can('reports.view') &&
      can('appointments.view') && {
        title: 'Pencil bookings',
        value: statsData?.pencil_booked ?? 0,
        subtitle: 'Awaiting payment',
        icon: FiEdit3,
        to: `${path('/appointments')}?status=pencil_booked`,
        tone: (statsData?.pencil_booked ?? 0) > 0 ? 'warning' : 'default',
      },
    can('billing.view') && {
      title: 'Outstanding bills',
      value: statsData?.outstanding_records ?? 0,
      subtitle: statsData?.outstanding_balance
        ? `${formatPrice(statsData.outstanding_balance)} total`
        : 'Unpaid or partial',
      icon: FiAlertCircle,
      to: `${path('/billing')}?payment_status=unpaid`,
      tone: (statsData?.outstanding_records ?? 0) > 0 ? 'warning' : 'default',
    },
    can('billing.verify') && {
      title: 'GCash verifications',
      value: statsData?.pending_payment_verifications ?? 0,
      subtitle: 'Proofs waiting review',
      icon: FiCreditCard,
      to: path('/payment-verifications'),
      tone: (statsData?.pending_payment_verifications ?? 0) > 0 ? 'warning' : 'default',
    },
    can('billing.view') && {
      title: 'Braces down payments',
      value: statsData?.pending_down_payments ?? 0,
      subtitle: 'Pending approval',
      icon: FiShield,
      to: path('/braces-approvals'),
      tone: (statsData?.pending_down_payments ?? 0) > 0 ? 'warning' : 'default',
    },
    can('reports.view') && {
      title: 'Revenue today',
      value: formatPrice(statsData?.revenue_today || 0),
      subtitle: 'Payments received today',
      icon: FiDollarSign,
      tone: 'success',
      progress: metricProgress(statsData?.revenue_today, statsData?.revenue_month),
    },
    can('reports.view') && {
      title: 'Revenue this month',
      value: formatPrice(statsData?.revenue_month || 0),
      subtitle: 'Collected this month',
      icon: FiTrendingUp,
      tone: 'success',
    },
  ].filter(Boolean);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${user?.first_name || user?.email}`}
        subtitle={`Roles: ${user?.role_slugs?.join(', ') || '—'}`}
      />

      <div className="staff-metric-grid">
        {cards.map((card) => (
          <StaffMetricCard key={card.title} loading={loading} {...card} />
        ))}
      </div>
    </div>
  );
}
