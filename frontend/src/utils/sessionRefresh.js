import axios from 'axios';
import { refreshFailureClearsSession } from './sessionRestore';
import { getRefreshToken, setTokens } from './storage';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

let inFlight = null;

async function refreshOnce() {
  const refresh = getRefreshToken();
  if (!refresh) return { ok: false, rejected: false };
  try {
    const { data } = await axios.post(`${API_BASE_URL}/users/token/refresh/`, { refresh });
    const access = data.access;
    setTokens(access, data.refresh ?? refresh);
    return { ok: true, access };
  } catch (error) {
    return { ok: false, rejected: refreshFailureClearsSession(error) };
  }
}

/** One refresh at a time so a reload and a heartbeat cannot rotate the token twice. */
export function refreshAccessToken() {
  if (!inFlight) {
    inFlight = refreshOnce().finally(() => {
      inFlight = null;
    });
  }
  return inFlight;
}
