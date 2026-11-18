import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { findAppointmentElement } from '../utils/notificationNavigation';

export function useScrollToAppointment({ ready = true, onLocate } = {}) {
  const location = useLocation();
  const appointmentId = location.state?.appointmentId;

  useEffect(() => {
    if (appointmentId == null || !ready) return undefined;

    onLocate?.(appointmentId);

    let attempts = 0;
    const tryScroll = () => {
      const el = findAppointmentElement(appointmentId);
      if (!el) return false;
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return true;
    };

    if (tryScroll()) return undefined;

    const timer = window.setInterval(() => {
      attempts += 1;
      if (tryScroll() || attempts > 24) window.clearInterval(timer);
    }, 50);

    return () => window.clearInterval(timer);
  }, [appointmentId, ready, onLocate]);
}
