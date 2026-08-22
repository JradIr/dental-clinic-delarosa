import {
  FiAlertCircle,
  FiCalendar,
  FiClock,
  FiDollarSign,
  FiEdit3,
  FiTrendingUp,
  FiUserPlus,
  FiUsers,
} from 'react-icons/fi';
import StaffMetricCard, { metricProgress } from '../staff/StaffMetricCard';
import { formatPrice } from '../../utils/formatters';

export default function AdminStatsGrid({ stats, path }) {
  const loading = stats.isLoading;
  const revenueToday = Number(stats.revenueToday || 0);
  const revenueMonth = Number(stats.revenueMonth || 0);
  const outstanding = Number(stats.outstandingBalance || 0);
  const activePatients = stats.activePatients || 0;
  const newPatients = stats.newPatientsMonth || 0;

  const cards = [
    {
      title: "Today's appointments",
      value: stats.todayCount,
      subtitle: 'Scheduled for today',
      icon: FiCalendar,
      to: path('/schedule'),
    },
    {
      title: 'Pencil bookings',
      value: stats.pencilCount,
      subtitle: 'Awaiting confirmation',
      icon: FiEdit3,
      to: `${path('/appointments')}?status=pencil_booked`,
      tone: (stats.pencilCount || 0) > 0 ? 'warning' : 'default',
    },
    {
      title: 'Waiting list',
      value: stats.waitingCount,
      subtitle: 'Active queue entries',
      icon: FiClock,
      to: path('/waiting-list'),
      tone: (stats.waitingCount || 0) > 0 ? 'warning' : 'default',
    },
    {
      title: 'Outstanding balance',
      value: formatPrice(outstanding),
      subtitle: `${stats.outstandingRecordCount || 0} unpaid or partial`,
      icon: FiAlertCircle,
      to: `${path('/billing')}?payment_status=unpaid`,
      tone: outstanding > 0 ? 'danger' : 'default',
    },
    {
      title: 'Revenue today',
      value: formatPrice(revenueToday),
      subtitle: 'Paid invoices today',
      icon: FiDollarSign,
      tone: 'success',
      progress: metricProgress(revenueToday, revenueMonth),
    },
    {
      title: 'Revenue this month',
      value: formatPrice(revenueMonth),
      subtitle: 'Collected this month',
      icon: FiTrendingUp,
      to: path('/reports'),
      tone: 'success',
    },
    {
      title: 'Active patients',
      value: activePatients,
      subtitle: 'Registered and active',
      icon: FiUsers,
      to: path('/patients'),
    },
    {
      title: 'New patients',
      value: newPatients,
      subtitle: 'Joined this month',
      icon: FiUserPlus,
      progress: metricProgress(newPatients, activePatients),
    },
  ];

  return (
    <div className="staff-metric-grid">
      {cards.map((card) => (
        <StaffMetricCard key={card.title} loading={loading} {...card} />
      ))}
    </div>
  );
}
