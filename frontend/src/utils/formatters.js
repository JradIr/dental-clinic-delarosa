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

export function auditActorLabel(actor) {
  if (!actor) return 'System';
  const name = (actor.full_name || `${actor.first_name || ''} ${actor.last_name || ''}`).trim();
  return name || actor.email || actor.username || `User #${actor.id}`;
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

function getApiBaseUrl() {
  return (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
}

function isRenderApi() {
  const url = import.meta.env.VITE_API_URL || '';
  // Production often uses same-origin `/api` (Vercel proxy → Render).
  return (
    /onrender\.com/i.test(url)
    || (Boolean(import.meta.env.PROD) && (!url || url === '/api' || url.startsWith('/api')))
  );
}

function isDeployedApi() {
  return Boolean(import.meta.env.PROD) || isRenderApi();
}

function isTimeoutError(error) {
  const code = error?.code || '';
  const message = String(error?.message || '');
  return code === 'ECONNABORTED' || /timeout/i.test(message);
}

function looksLikeDatabaseFailure(text) {
  return /operationalerror|could not connect|connection refused|connection timed out|database|aiven|postgres|psycopg|ssl connection|too many connections/i.test(
    String(text || '')
  );
}

function messageFromHealthPayload(data, httpStatus) {
  if (!data || typeof data !== 'object') return '';
  if (data.database === 'error' || data.status === 'degraded') {
    return 'The clinic database (Aiven) is not connected or unavailable. The API on Render is up, but login cannot work until the database connection is restored.';
  }
  if (httpStatus === 503) {
    return 'The clinic API on Render returned 503 Service Unavailable. It may be restarting — try again shortly.';
  }
  return '';
}

/** Network / offline messages — no local runserver or npm instructions. */
export function getUnreachableApiMessage(error) {
  const onRender = isRenderApi() || isDeployedApi();
  if (isTimeoutError(error)) {
    if (onRender) {
      return 'Cannot reach the clinic API on Render in time (timeout). The service may be waking up or redeploying — wait about a minute and try again.';
    }
    return 'The API request timed out. The backend may be offline or overloaded. Please try again.';
  }
  if (error?.code === 'ERR_NETWORK') {
    if (onRender) {
      return 'Cannot connect to the clinic API on Render. The service may be offline, sleeping, or redeploying. Check your internet connection, wait a minute, then try again.';
    }
    return 'Cannot connect to the API. Check your internet connection, or confirm the backend is available.';
  }
  if (onRender) {
    return 'Cannot reach the clinic API on Render. Check your internet connection and try again.';
  }
  return 'Cannot reach the API. Check your internet connection and try again.';
}

function errorDetailSentence(detail) {
  if (detail == null || detail === '') return '';
  if (Array.isArray(detail)) {
    if (detail.length === 0) return '';
    if (detail.length === 1) return errorDetailSentence(detail[0]);
    return detail.map((item) => errorDetailSentence(item)).filter(Boolean).join(' ');
  }
  if (typeof detail === 'object') {
    if (detail.detail != null) return errorDetailSentence(detail.detail);
    const values = Object.values(detail);
    if (values.length === 1) return errorDetailSentence(values[0]);
  }
  return String(detail);
}

export function parseApiError(error) {
  if (!error?.response) {
    return getUnreachableApiMessage(error);
  }

  const status = error.response.status;
  const data = error.response.data;

  if (data && typeof data === 'object') {
    const healthMsg = messageFromHealthPayload(data, status);
    if (healthMsg) return healthMsg;
  }

  if (status === 502 || status === 504) {
    return `The clinic API on Render returned HTTP ${status} (gateway error). The web service may be restarting or overloaded — try again shortly.`;
  }

  if (status === 503) {
    return 'The clinic API on Render is unavailable (HTTP 503). It may be redeploying — try again in a minute.';
  }

  if (!data) {
    if (status === 500) {
      return 'The clinic API on Render hit a server error (HTTP 500). Please try again.';
    }
    return error?.message || `Request failed (HTTP ${status}).`;
  }

  if (Array.isArray(data)) {
    return errorDetailSentence(data);
  }

  if (typeof data === 'string') {
    if (looksLikeDatabaseFailure(data) || isHtmlErrorResponse(data)) {
      if (looksLikeDatabaseFailure(data)) {
        return 'Login could not complete because the clinic database (Aiven) is not connected or returned an error. Render may still be up — the database needs to be fixed.';
      }
      return 'The clinic API on Render hit a server error. Please try again shortly.';
    }
    return data;
  }

  if (data.detail != null && data.detail !== '') {
    const detail = errorDetailSentence(data.detail);
    if (looksLikeDatabaseFailure(detail) || isHtmlErrorResponse(detail)) {
      if (looksLikeDatabaseFailure(detail)) {
        return 'The clinic database (Aiven) is not connected or returned an error. Please try again after the database is restored.';
      }
      return 'The clinic API on Render hit a server error. Please try again shortly.';
    }
    if (status === 403 && detail.toLowerCase().includes('staff access')) {
      return `${detail} Use the Admin portal at /admin (not the patient login).`;
    }
    return detail;
  }

  if (data.non_field_errors) return errorDetailSentence(data.non_field_errors);
  const entries = Object.entries(data);
  if (entries.length === 1 && (/^\d+$/.test(entries[0][0]) || entries[0][0] === '0')) {
    return errorDetailSentence(entries[0][1]);
  }
  return entries
    .map(([key, val]) => `${key}: ${Array.isArray(val) ? val.join(', ') : val}`)
    .join('; ');
}

/**
 * Login-specific errors: probe /health/ when needed to separate Render vs Aiven failures.
 */
export async function parseLoginError(error) {
  const status = error?.response?.status;
  const data = error?.response?.data;

  if (data && typeof data === 'object') {
    const healthMsg = messageFromHealthPayload(data, status);
    if (healthMsg) return healthMsg;
  }

  if (status === 429) {
    return parseApiError(error) || 'Too many attempts. Try again in 15 minutes.';
  }

  if (status === 400 || status === 401) {
    const fromDetail = errorDetailSentence(data?.detail ?? data);
    const parsed = parseApiError(error) || fromDetail || '';
    if (/currently in use/i.test(parsed)) {
      return 'This account is currently in use. You cannot log in right now.';
    }
    return parsed.replace(/^\d+:\s*/, '') || 'Login failed. Check your email and password.';
  }

  if (status === 403) {
    return parseApiError(error) || 'This account is not allowed to sign in here.';
  }

  if (status === 502 || status === 504) {
    return `Cannot sign in — the clinic API on Render returned HTTP ${status}. The service may be restarting.`;
  }

  if (status === 503) {
    return parseApiError(error);
  }

  if (status === 500) {
    const raw = typeof data === 'string' ? data : JSON.stringify(data || '');
    if (looksLikeDatabaseFailure(raw)) {
      return 'Cannot sign in — the clinic database (Aiven) is not connected or returned an error. The API on Render is responding, but the database must be restored.';
    }
    return parseApiError(error) || 'Cannot sign in — the clinic API on Render returned HTTP 500.';
  }

  if (error?.response) {
    return parseApiError(error) || `Login failed (HTTP ${status}).`;
  }

  // No HTTP response: see whether Render answers health (Aiven vs fully down).
  const base = getApiBaseUrl();
  if (base && (isRenderApi() || isDeployedApi())) {
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 10000);
      const res = await fetch(`${base}/health/`, { signal: controller.signal, cache: 'no-store' });
      window.clearTimeout(timer);
      let payload = {};
      try {
        payload = await res.json();
      } catch {
        payload = {};
      }
      const healthMsg = messageFromHealthPayload(payload, res.status);
      if (healthMsg) return healthMsg;
      if (res.ok) {
        if (isTimeoutError(error)) {
          return 'The clinic API on Render is reachable, but login timed out. Wait a moment and try again.';
        }
        return 'The clinic API on Render is reachable, but login did not complete. Check your email and password, then try again.';
      }
      if (res.status >= 500) {
        return `Cannot sign in — the clinic API on Render returned HTTP ${res.status}. The service may be restarting.`;
      }
    } catch {
      return 'Cannot reach the clinic API on Render. The service appears offline, asleep, or unreachable. Wait about a minute and try again.';
    }
  }

  return getUnreachableApiMessage(error);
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
