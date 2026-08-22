import { forwardRef, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiBell } from 'react-icons/fi';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
} from '../../hooks/useNotifications';

const PREVIEW_COUNT = 6;

function formatNoticeTime(isoStr) {
  if (!isoStr) return '';
  const date = new Date(isoStr);
  if (Number.isNaN(date.getTime())) return '';

  const diffMs = Date.now() - date.getTime();
  const mins = Math.max(0, Math.round(diffMs / 60000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' });
}

const PatientNotificationMenu = forwardRef(function PatientNotificationMenu(
  { open, onToggle, onClose, menuId, notifications, unreadCount, viewAllTo = '/patient/notifications' },
  ref,
) {
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();
  const marking = markRead.isPending || markAllRead.isPending;
  const preview = notifications.slice(0, PREVIEW_COUNT);
  const [confirmMarkAll, setConfirmMarkAll] = useState(false);

  useEffect(() => {
    if (!open) setConfirmMarkAll(false);
  }, [open]);

  const handleItemClick = (notice) => {
    if (!notice.is_read) markRead.mutate(notice.id);
  };

  const handleConfirmMarkAll = () => {
    markAllRead.mutate(undefined, {
      onSettled: () => setConfirmMarkAll(false),
    });
  };

  return (
    <div className="portal-notice" ref={ref}>
      <button
        type="button"
        className="portal-notice-trigger"
        aria-label={
          unreadCount > 0
            ? `Notifications, ${unreadCount} unread`
            : 'Notifications'
        }
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={onToggle}
      >
        <FiBell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="portal-notice-badge">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>
      {open && (
        <div id={menuId} className="portal-notice-menu" role="menu" aria-label="Notifications">
          <div className="portal-notice-head">
            <p className="portal-notice-title">Notifications</p>
          </div>
          {preview.length === 0 ? (
            <p className="portal-notice-empty">No notifications yet.</p>
          ) : (
            <ul className="portal-notice-list">
              {preview.map((notice) => (
                <li key={notice.id}>
                  <button
                    type="button"
                    role="menuitem"
                    className={`portal-notice-item${notice.is_read ? '' : ' is-unread'}`}
                    onClick={() => handleItemClick(notice)}
                  >
                    <span className="portal-notice-item-title">{notice.title}</span>
                    <span className="portal-notice-item-message">{notice.message}</span>
                    <span className="portal-notice-item-time">{formatNoticeTime(notice.created_at)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="portal-notice-footer">
            {confirmMarkAll ? (
              <div className="portal-notice-confirm" role="alertdialog" aria-labelledby={`${menuId}-confirm`}>
                <p id={`${menuId}-confirm`} className="portal-notice-confirm-text">
                  Are you sure?
                </p>
                <div className="portal-notice-actions">
                  <button
                    type="button"
                    className="portal-notice-action portal-notice-action--ghost"
                    disabled={marking}
                    onClick={() => setConfirmMarkAll(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="portal-notice-action portal-notice-action--yes"
                    disabled={marking}
                    onClick={handleConfirmMarkAll}
                  >
                    Yes
                  </button>
                </div>
              </div>
            ) : (
              <div className="portal-notice-actions">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    className="portal-notice-action"
                    disabled={marking}
                    onClick={() => setConfirmMarkAll(true)}
                  >
                    Mark all as read
                  </button>
                )}
                <Link
                  to={viewAllTo}
                  role="menuitem"
                  className="portal-notice-action"
                  onClick={onClose}
                >
                  View all notifications
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
});

export default PatientNotificationMenu;
