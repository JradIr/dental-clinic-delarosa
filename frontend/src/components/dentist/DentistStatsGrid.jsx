import {
  FiCalendar,
  FiCheckCircle,
  FiClock,
  FiUserPlus,
  FiUsers,
  FiActivity,
  FiAlertCircle,
  FiInbox,
} from 'react-icons/fi';
import StaffMetricCard, { metricProgress } from '../staff/StaffMetricCard';

export default function DentistStatsGrid({ stats, path }) {
  const loading = stats.isLoading;
  const todayCount = stats.todayCount || 0;
  const remaining = stats.remainingToday ?? 0;
  const completed = stats.completedToday ?? 0;

  const cards = [
    {
      title: "Today's appointments",
      value: todayCount,
      subtitle: 'On your schedule',
      icon: FiCalendar,
      to: path('/schedule'),
    },
    {
      title: 'Remaining today',
      value: remaining,
      subtitle: 'Still to see',
      icon: FiClock,
      progress: metricProgress(completed, todayCount),
    },
    {
      title: 'Completed today',
      value: completed,
      subtitle: 'Visits closed',
      icon: FiCheckCircle,
      tone: 'success',
    },
    {
      title: 'Active patients',
      value: stats.activePatients,
      subtitle: 'In your clinic records',
      icon: FiUsers,
      to: path('/patients'),
    },
    {
      title: 'Pending appointments',
      value: stats.pendingAppointments,
      subtitle: 'Need confirmation',
      icon: FiInbox,
      tone: (stats.pendingAppointments || 0) > 0 ? 'warning' : 'default',
      to: path('/appointments'),
    },
    {
      title: 'Braces approvals',
      value: stats.pendingDownPayments,
      subtitle: 'Down payments pending',
      icon: FiAlertCircle,
      to: path('/braces-approvals'),
      tone: (stats.pendingDownPayments || 0) > 0 ? 'warning' : 'default',
    },
    {
      title: 'New patients',
      value: stats.newPatientsMonth,
      subtitle: 'Joined this month',
      icon: FiUserPlus,
      progress: metricProgress(stats.newPatientsMonth, stats.activePatients),
    },
    {
      title: 'Caseload today',
      value: todayCount ? `${completed}/${todayCount}` : '—',
      subtitle: 'Completed of scheduled',
      icon: FiActivity,
      progress: metricProgress(completed, todayCount),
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
