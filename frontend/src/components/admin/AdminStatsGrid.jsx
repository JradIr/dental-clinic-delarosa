import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FiAlertCircle,
  FiCalendar,
  FiChevronLeft,
  FiChevronRight,
  FiClock,
  FiDollarSign,
  FiEdit3,
  FiTrendingUp,
  FiUserPlus,
  FiUsers,
} from 'react-icons/fi';
import StaffMetricCard, { metricProgress } from '../staff/StaffMetricCard';
import QueryState from '../common/QueryState';
import { formatPrice } from '../../utils/formatters';

function AdminPatientsMetricCard({ stats, path, resetToken = 0 }) {
  const [view, setView] = useState('total');

  useEffect(() => {
    setView('total');
  }, [resetToken]);

  const totalPatients = stats.totalPatients ?? 0;
  const activePatients = stats.activePatients ?? 0;
  const showingTotal = view === 'total';
  const title = showingTotal ? 'Total patients' : 'Active patients';
  const subtitle = showingTotal ? 'All patient records' : 'Registered and active';
  const value = showingTotal ? totalPatients : activePatients;

  const switchView = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setView((current) => (current === 'total' ? 'active' : 'total'));
  };

  return (
    <div className="card staff-metric-card !p-0">
      <Link to={path('/patients')} className="block p-4 pb-2">
        <div className="flex items-start justify-between gap-3">
          <p className="text-[13px] font-medium leading-snug text-clinic-subtle">{title}</p>
          <FiUsers className="mt-0.5 h-[18px] w-[18px] shrink-0 text-clinic-muted" aria-hidden />
        </div>
        <QueryState
          isLoading={stats.isLoading}
          skeleton={<div className="mt-3 h-8 w-20 animate-pulse rounded bg-slate-200/70" />}
        >
          <p className="staff-metric-card__value mt-3 text-clinic-heading">{value}</p>
          <p className="mt-2 text-xs leading-snug text-clinic-muted">{subtitle}</p>
        </QueryState>
      </Link>
      <div className="flex items-center justify-between px-4 pb-3">
        <button
          type="button"
          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-clinic-subtle hover:bg-clinic-50 hover:text-clinic-heading"
          aria-label="Show previous patient count"
          onClick={switchView}
        >
          <FiChevronLeft className="h-5 w-5" aria-hidden />
        </button>
        <button
          type="button"
          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-clinic-subtle hover:bg-clinic-50 hover:text-clinic-heading"
          aria-label="Show next patient count"
          onClick={switchView}
        >
          <FiChevronRight className="h-5 w-5" aria-hidden />
        </button>
      </div>
    </div>
  );
}

export default function AdminStatsGrid({ stats, path, patientsViewReset = 0 }) {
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
      subtitle: 'Payments received today',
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
      title: 'New patients',
      value: newPatients,
      subtitle: 'Joined this month',
      icon: FiUserPlus,
      progress: metricProgress(newPatients, activePatients),
    },
  ];

  return (
    <div className="staff-metric-grid">
      {cards.slice(0, 6).map((card) => (
        <StaffMetricCard key={card.title} loading={loading} {...card} />
      ))}
      <AdminPatientsMetricCard stats={stats} path={path} resetToken={patientsViewReset} />
      {cards.slice(6).map((card) => (
        <StaffMetricCard key={card.title} loading={loading} {...card} />
      ))}
    </div>
  );
}
