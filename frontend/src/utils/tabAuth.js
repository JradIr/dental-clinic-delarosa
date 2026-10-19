/** True when /me is still the account this tab signed in as. */
export function accountsMatch(previous, next) {
  if (!previous || !next) return true;
  if (previous.id != null && next.id != null) {
    return String(previous.id) === String(next.id);
  }
  if (previous.email && next.email) return previous.email === next.email;
  return true;
}

/**
 * Copy a legacy shared login into this tab once, then delete it from localStorage
 * so a later login in another tab cannot overwrite this one.
 */
export function migrateSharedAuthKeys(session, local, keys) {
  for (const key of keys) {
    if (!session.get(key)) {
      const legacy = local.get(key);
      if (legacy) session.set(key, legacy);
    }
    local.delete(key);
  }
}
