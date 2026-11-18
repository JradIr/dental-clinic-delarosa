import { useState } from 'react';
import PageHeader from '../../components/common/PageHeader';
import NotificationList from '../../components/notifications/NotificationList';
import QueryState from '../../components/common/QueryState';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from '../../hooks/useNotifications';
import { useStaffPaths } from '../../hooks/useStaffPaths';

export default function StaffNotificationsPage() {
  const { basePath } = useStaffPaths();
  const notifications = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const [marking, setMarking] = useState(false);

  const list = notifications.data || [];

  const handleMarkRead = async (id) => {
    setMarking(true);
    try {
      await markRead.mutateAsync(id);
    } finally {
      setMarking(false);
    }
  };

  const handleMarkAllRead = async () => {
    setMarking(true);
    try {
      await markAllRead.mutateAsync();
    } finally {
      setMarking(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        subtitle="Clinic alerts — patient cancellations, and other updates"
      />

      <QueryState
        isLoading={notifications.isLoading}
        isError={notifications.isError}
        error={notifications.error}
        onRetry={() => notifications.refetch()}
      >
        <NotificationList
          notifications={list}
          onMarkRead={handleMarkRead}
          onMarkAllRead={handleMarkAllRead}
          marking={marking}
          portalPrefix={basePath}
        />
      </QueryState>
    </div>
  );
}
