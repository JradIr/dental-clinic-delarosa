export const PORTAL_IDS = {
  patient: 'patient',
  receptionist: 'receptionist',
  dentist: 'dentist',
  admin: 'admin',
};

export const PORTAL_THEMES = {
  [PORTAL_IDS.patient]: {
    accent: '#00a3a3',
    cardBorder: 'border-clinic-200',
    cardHover: 'hover:border-clinic-400',
  },
  [PORTAL_IDS.receptionist]: {
    accent: '#0ea5e9',
    cardBorder: 'border-sky-200',
    cardHover: 'hover:border-sky-400',
  },
  [PORTAL_IDS.dentist]: {
    accent: '#724e93',
    cardBorder: 'border-purple-200',
    cardHover: 'hover:border-purple-400',
  },
  [PORTAL_IDS.admin]: {
    accent: '#d97706',
    cardBorder: 'border-amber-200',
    cardHover: 'hover:border-amber-400',
  },
};

export function getPortalIdFromPrefix(basePath) {
  if (basePath === '/admin') return PORTAL_IDS.admin;
  if (basePath === '/dentist') return PORTAL_IDS.dentist;
  if (basePath === '/receptionist') return PORTAL_IDS.receptionist;
  return PORTAL_IDS.receptionist;
}
