export function formatPrice(price) {
  return `₱${Number(price).toLocaleString()}`;
}

export function formatDuration(minutes) {
  if (!minutes) return '0 min';
  if (minutes < 60) return `${minutes} min`;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (mins === 0) return hrs === 1 ? '1 hour' : `${hrs} hours`;
  return `${hrs} hr ${mins} min`;
}

export function formatDurationShort(minutes) {
  if (minutes < 60) return `${minutes}min`;
  const hours = minutes / 60;
  return hours === 1 ? '1hr' : `${hours}hrs`;
}

export function formatDate(dateStr) {
  if (!dateStr) return '';
  const date = typeof dateStr === 'string' ? new Date(`${dateStr}T00:00:00`) : dateStr;
  return date.toLocaleDateString('en-PH', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatTime(timeStr) {
  if (!timeStr) return '';
  const [h, m] = timeStr.split(':');
  const hour = parseInt(h, 10);
  const ampm = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 || 12;
  return `${h12}:${m} ${ampm}`;
}

/** Relative visit label, e.g. "Today · 10:30 AM", "In 3 days · 2:00 PM". */
export function formatVisitCountdown(dateStr, timeStr) {
  if (!dateStr) return '';

  const rawTime = (timeStr || '00:00').slice(0, 5);
  const [hh = '00', mm = '00'] = rawTime.split(':');
  const visit = new Date(`${dateStr}T${hh.padStart(2, '0')}:${mm.padStart(2, '0')}:00`);
  if (Number.isNaN(visit.getTime())) return formatDate(dateStr);

  const timeLabel = timeStr ? formatTime(timeStr) : '';
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfVisit = new Date(visit.getFullYear(), visit.getMonth(), visit.getDate());
  const dayDiff = Math.round((startOfVisit - startOfToday) / 86400000);

  if (dayDiff === 0) return timeLabel ? `Today · ${timeLabel}` : 'Today';
  if (dayDiff === 1) return timeLabel ? `Tomorrow · ${timeLabel}` : 'Tomorrow';
  if (dayDiff > 1 && dayDiff < 7) {
    return timeLabel ? `In ${dayDiff} days · ${timeLabel}` : `In ${dayDiff} days`;
  }
  if (dayDiff >= 7) {
    return timeLabel ? `${formatDate(dateStr)} · ${timeLabel}` : formatDate(dateStr);
  }
  return timeLabel ? `Today · ${timeLabel}` : 'Upcoming';
}

export function formatDateTime(isoStr) {
  if (!isoStr) return '';
  return new Date(isoStr).toLocaleString('en-PH');
}

function isHtmlErrorResponse(text) {
  if (typeof text !== 'string') return false;
  const sample = text.trim().slice(0, 2000).toLowerCase();
  return (
    sample.startsWith('<!doctype html')
    || sample.startsWith('<html')
    || /server error\s*\(\s*5\d{2}\s*\)/i.test(text)
    || sample.includes('django settings')
    || sample.includes('traceback')
    || sample.includes('operationalerror')
  );
}

function isDeployedApi() {
  const url = import.meta.env.VITE_API_URL || '';
  return Boolean(import.meta.env.PROD) || /onrender\.com/i.test(url);
}

function isTimeoutError(error) {
  const code = error?.code || '';
  const message = String(error?.message || '');
  return code === 'ECONNABORTED' || /timeout/i.test(message);
}

/** Shown when the live API is asleep, slow, or unreachable — never tells users to run runserver. */
export function getUnreachableApiMessage(error) {
  const deployed = isDeployedApi();
  if (isTimeoutError(error) || error?.code === 'ERR_NETWORK') {
    if (deployed) {
      return 'The clinic API is starting up. Wait about a minute and try again — you do not need runserver or npm run dev for the live site.';
    }
    return 'The API timed out. For local development only, start python manage.py runserver.';
  }
  if (deployed) {
    return 'Cannot reach the clinic API. Check your internet connection and retry. The live Vercel site does not need runserver or npm run dev.';
  }
  return 'Cannot reach the server. For local development, start python manage.py runserver and use the Vite URL from npm run dev.';
}

export function parseApiError(error) {
  if (!error?.response) {
    return getUnreachableApiMessage(error);
  }
  const data = error.response.data;
  if (!data) return error?.message || 'An unexpected error occurred.';
  if (typeof data === 'string') {
    if (isHtmlErrorResponse(data)) return 'Server error. Please try again later.';
    return data;
  }
  if (data.detail) {
    const detail = String(data.detail);
    if (isHtmlErrorResponse(detail)) return 'Server error. Please try again later.';
    if (error?.response?.status === 403 && detail.toLowerCase().includes('staff access')) {
      return `${detail} Use the Admin portal at /admin (not the patient login).`;
    }
    return detail;
  }
  if (data.non_field_errors) return data.non_field_errors.join(' ');
  return Object.entries(data)
    .map(([key, val]) => `${key}: ${Array.isArray(val) ? val.join(', ') : val}`)
    .join('; ');
}

export function unwrapList(data) {
  return data?.results ?? data ?? [];
}

export function parsePaymentSubmitError(error) {
  const data = error?.response?.data;
  const refMessages = data?.reference_number;
  const refText = Array.isArray(refMessages) ? refMessages.join(' ') : refMessages;

  if (refText && refText.toLowerCase().includes('already used')) {
    return {
      message:
        'This GCash receipt was already used for another payment. Please upload a different receipt.',
      isDuplicateReference: true,
    };
  }

  const pendingBill = data?.billing_record_id;
  const pendingText = Array.isArray(pendingBill) ? pendingBill.join(' ') : pendingBill;
  if (pendingText?.toLowerCase().includes('pending review')) {
    return {
      message:
        'You already have a payment proof pending review for this bill. Please wait for the clinic to review it.',
      isDuplicateReference: false,
    };
  }

  if (pendingText?.toLowerCase().includes('no remaining balance')) {
    return {
      message:
        'This bill no longer has a balance to pay. Your appointment may have been cancelled or already paid. Refresh the page and book again if needed.',
      isDuplicateReference: false,
    };
  }

  return {
    message: parseApiError(error),
    isDuplicateReference: false,
  };
}
