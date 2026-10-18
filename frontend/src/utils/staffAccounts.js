import { ROLES } from './constants';

const MANAGED_STAFF_ROLES = [ROLES.DENTIST, ROLES.RECEPTIONIST];

export function canManageStaffAccount(actor, target) {
  if (!target || !actor) return false;
  if (target.id === actor.id) return false;
  if (target.role_slugs?.includes(ROLES.ADMIN)) return false;
  return target.role_slugs?.some((role) => MANAGED_STAFF_ROLES.includes(role));
}
