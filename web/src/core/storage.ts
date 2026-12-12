/**
 * Brand-unified localStorage compatibility layer for Jelly AI (gdai:*).
 * Reads `gdai:<key>` first, seamlessly falls back to legacy `moshu:<key>` (migrating on read),
 * and optionally mirrors critical boot keys to legacy keys for zero-FOUC backward compatibility.
 */
const PRIMARY_PREFIX = 'gdai:';
const LEGACY_PREFIX = 'moshu:';

export function readBrandStorage(key: string): string | null {
  try {
    const primary = window.localStorage.getItem(PRIMARY_PREFIX + key);
    if (primary !== null) return primary;
    const legacy = window.localStorage.getItem(LEGACY_PREFIX + key);
    if (legacy !== null) {
      window.localStorage.setItem(PRIMARY_PREFIX + key, legacy);
      return legacy;
    }
  } catch {}
  return null;
}

export function writeBrandStorage(
  key: string,
  value: string,
  { mirrorLegacy = false }: { mirrorLegacy?: boolean } = {},
): void {
  try {
    window.localStorage.setItem(PRIMARY_PREFIX + key, value);
    if (mirrorLegacy) {
      window.localStorage.setItem(LEGACY_PREFIX + key, value);
    }
  } catch {}
}

export function removeBrandStorage(key: string): void {
  try {
    window.localStorage.removeItem(PRIMARY_PREFIX + key);
    window.localStorage.removeItem(LEGACY_PREFIX + key);
  } catch {}
}

export function isBrandStorageKey(storageKey: string | null, logicalKey: string): boolean {
  return storageKey === PRIMARY_PREFIX + logicalKey || storageKey === LEGACY_PREFIX + logicalKey;
}
