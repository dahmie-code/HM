storage.js:
export const STORAGE_KEYS = {
  SUPPLIES: 'hopeclinic.supplies',
  LOGS: 'hopeclinic.logs',
};

// Detect whether localStorage is actually usable in the current context.
function isStorageAvailable() {
  try {
    const probe = '__hopeclinic_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return true;
  } catch (err) {
    return false;
  }
}

// Read and parse a JSON value by key. Returns fallback on miss or corruption.
export function readJSON(key, fallback = null) {
  if (!isStorageAvailable()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch (err) {
    console.warn(`[storage] failed to read "${key}":`, err);
    return fallback;
  }
}

// Serialize and write a JSON value by key. Returns true on success.
export function writeJSON(key, value) {
  if (!isStorageAvailable()) return false;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (err) {
    console.warn(`[storage] failed to write "${key}":`, err);
    return false;
  }
}

// Remove a single namespaced key.
export function remove(key) {
  if (!isStorageAvailable()) return false;
  try {
    window.localStorage.removeItem(key);
    return true;
  } catch (err) {
    console.warn(`[storage] failed to remove "${key}":`, err);
    return false;
  }
}

// ---- Domain-specific helpers ------------------------------------------------

// Load persisted supplies; falls back to the provided seed array.
export function loadSupplies(fallback = []) {
  return readJSON(STORAGE_KEYS.SUPPLIES, fallback);
}

// Persist the full supplies array.
export function saveSupplies(supplies) {
  return writeJSON(STORAGE_KEYS.SUPPLIES, supplies);
}

// Load persisted transaction audit logs; falls back to the provided seed array.
export function loadLogs(fallback = []) {
  return readJSON(STORAGE_KEYS.LOGS, fallback);
}

// Persist the full transaction audit log array.
export function saveLogs(logs) {
  return writeJSON(STORAGE_KEYS.LOGS, logs);
}

// Clear all SupplyHub-owned keys (used for hard resets / re-seeding).
export function clearAll() {
  remove(STORAGE_KEYS.SUPPLIES);
  remove(STORAGE_KEYS.LOGS);
}
