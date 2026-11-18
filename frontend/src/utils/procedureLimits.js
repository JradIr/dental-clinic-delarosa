export const MAX_ORDINARY_PROCEDURES = 3;
export const ORDINARY_PROCEDURE_LIMIT_MESSAGE =
  'You can book at most three procedures in one visit.';
export const BRACES_ALONE_MESSAGE =
  'Braces must be booked by itself. Do not add other procedures.';

export function isBracesProcedure(procedure) {
  const slug = (procedure?.slug || '').trim().toLowerCase();
  const compact = String(procedure?.name || '')
    .toLowerCase()
    .replace(/\s+/g, '');
  return slug === 'braces-orthodontics' || compact === 'braces/orthodontics';
}

export function procedureSelectionError(procedures) {
  const list = procedures || [];
  if (!list.length) return '';
  const bracesCount = list.filter(isBracesProcedure).length;
  if (bracesCount && list.length > 1) return BRACES_ALONE_MESSAGE;
  if (!bracesCount && list.length > MAX_ORDINARY_PROCEDURES) {
    return ORDINARY_PROCEDURE_LIMIT_MESSAGE;
  }
  return '';
}
