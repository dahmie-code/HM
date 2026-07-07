test.js:
import test from 'node:test';
import assert from 'node:assert/strict';

// Mock Dataset
const mockSupplies = [
  { id: "TEST-01", name: "Imminent Expiry Item", quantity: 50, reorderLevel: 10, expiryDate: "2026-08-01", infrequent: false, fifo: true },
  { id: "TEST-02", name: "Distant Expiry Item", quantity: 5, reorderLevel: 20, expiryDate: "2029-12-31", infrequent: true, fifo: false },
  { id: "TEST-03", name: "Out of Stock Critical Care", quantity: 0, reorderLevel: 5, expiryDate: null, infrequent: true, fifo: false }
];

// TEST SUITE 1: MATH COMPONENT
test('Dashboard KPI Aggregator Module Analytics', async (t) => {
  await t.test('Should accurately calculate low stock tallies and sum line volumes', () => {
    let totalUnits = 0;
    let lowStock = 0;
    
    for (const item of mockSupplies) {
      totalUnits += item.quantity;
      if (item.quantity <= item.reorderLevel) lowStock += 1;
    }

    assert.equal(totalUnits, 55, 'Total physical supply units should equal 55');
    assert.equal(lowStock, 2, 'Should identify exactly 2 items running at or below safety thresholds');
  });
});

//TEST SUITE 2: CLINICAL EXPIRATION DATE BOUNDARIES 
test('Inventory Expiration View Filters and Date Constraints', async (t) => {
  await t.test('Should identify items expiring within the critical 90-day window', () => {
    // Current fixed execution snapshot: July 2, 2026
    const simulatedToday = new Date("2026-07-02");
    
    const checkIsExpiringSoon = (expiryDateStr) => {
      if (!expiryDateStr) return false;
      const expiry = new Date(expiryDateStr);
      const diffTime = expiry.getTime() - simulatedToday.getTime();
      const days = diffTime / (1000 * 60 * 60 * 24);
      return days <= 90;
    };

    const item1Expiring = checkIsExpiringSoon(mockSupplies[0].expiryDate); // 2026-08-01 (approx 30 days away)
    const item2Expiring = checkIsExpiringSoon(mockSupplies[1].expiryDate); // 2029-12-31 (years away)

    assert.equal(item1Expiring, true, 'Item expiring in August 2026 must clear the 90-day alert gate');
    assert.equal(item2Expiring, false, 'Item expiring in 2029 must stay clean from the near-term warning dashboard');
  });
});

//TEST SUITE 3: IMMUTABLE STATE MUTATION LAWS
test('Core Controller State Mutation Framework', async (t) => {
  await t.test('Should correctly subtract units during outbound dispatch without mutating source parameters', () => {
    const targetProductId = "TEST-01";
    const dispenseAmount = 10;

    const updatedSupplies = mockSupplies.map(s => 
      s.id === targetProductId ? { ...s, quantity: s.quantity - dispenseAmount } : s
    );

    const initialItem = mockSupplies.find(s => s.id === targetProductId);
    const mutatedItem = updatedSupplies.find(s => s.id === targetProductId);

    assert.equal(initialItem.quantity, 50, 'Original source array data should remain clean and immutable');
    assert.equal(mutatedItem.quantity, 40, 'Target supply quantity should correctly scale down to 40 units');
  });
});

exportCSV.js:
export function escapeCell(value) {
  const str = value == null ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

// Build a CSV text string from an array of row objects.
//   rows    : array of plain objects (the live tabular data)
//   columns : optional ordered column spec; each entry is either a string key
//             or { key, header }. When omitted, keys are inferred from rows[0].
export function buildCSV(rows, columns) {
  if (!Array.isArray(rows) || rows.length === 0) return '';

  const cols = (columns && columns.length
    ? columns
    : Object.keys(rows[0]).map((key) => ({ key, header: key }))
  ).map((c) => (typeof c === 'string' ? { key: c, header: c } : c));

  const headerLine = cols.map((c) => escapeCell(c.header ?? c.key)).join(',');
  const bodyLines = rows.map((row) =>
    cols.map((c) => escapeCell(row[c.key])).join(',')
  );

  return [headerLine, ...bodyLines].join('\r\n');
}

// Trigger a browser download of arbitrary text as a file via an object URL.
export function downloadText(text, filename = 'export.csv', mime = 'text/csv') {
  // Prepend a UTF-8 BOM so Excel renders accented characters correctly.
  const blob = new Blob(['\uFEFF', text], { type: `${mime};charset=utf-8;` });
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';

  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  // Release the object URL on the next tick once the download has kicked off.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

// Convenience one-shot: build CSV from rows and immediately download it.
//   rows     : array of row objects
//   filename : output file name
//   columns  : optional ordered column spec (see buildCSV)
export function exportCSV(rows, filename = 'inventory.csv', columns) {
  const csv = buildCSV(rows, columns);
  downloadText(csv, filename);
  return csv;
}

filters.js:
export function searchSupplies(supplies, query) {
  const term = String(query ?? '').trim().toLowerCase();
  if (!term) return [...supplies];
  return supplies.filter((item) => {
    const name = String(item.name ?? '').toLowerCase();
    const id = String(item.id ?? '').toLowerCase();
    return name.includes(term) || id.includes(term);
  });
}

// ---- Quick toggle filters ---------------------------------------------------

// Filter by owning clinic pool tag (e.g. 'NP Clinic' | 'Walk-In Clinic').
// A null/empty pool returns all items.
export function filterByPool(supplies, pool) {
  if (!pool) return [...supplies];
  return supplies.filter((item) => item.pool === pool);
}

// Items at or below their reorder threshold (active low-stock state).
export function filterLowStock(supplies) {
  return supplies.filter((item) => item.quantity <= item.reorderLevel);
}

// Items under strict First-In-First-Out rotation rules.
export function filterFIFO(supplies) {
  return supplies.filter((item) => item.fifo === true);
}

// Low-frequency / high-criticality emergency standby markers.
export function filterInfrequent(supplies) {
  return supplies.filter((item) => item.infrequent === true);
}

// ---- Composable toggle map --------------------------------------------------

// Apply a set of boolean toggles in one pass. Unset/false toggles are ignored.
//   toggles = { pool, lowStock, fifo, infrequent }
export function applyFilters(supplies, toggles = {}) {
  let result = [...supplies];
  if (toggles.pool) result = filterByPool(result, toggles.pool);
  if (toggles.lowStock) result = filterLowStock(result);
  if (toggles.fifo) result = filterFIFO(result);
  if (toggles.infrequent) result = filterInfrequent(result);
  return result;
}

// ---- Sorting ----------------------------------------------------------------

// Sort directions.
export const SORT_DIR = { ASC: 'asc', DESC: 'desc' };

// Generic, type-aware sort by a single field key. Strings compare locale-aware
// and case-insensitive; numbers compare numerically; null/undefined sink last.
export function sortBy(supplies, key, dir = SORT_DIR.ASC) {
  const factor = dir === SORT_DIR.DESC ? -1 : 1;
  return [...supplies].sort((a, b) => {
    const av = a[key];
    const bv = b[key];

    if (av == null && bv == null) return 0;
    if (av == null) return 1;
    if (bv == null) return -1;

    if (typeof av === 'number' && typeof bv === 'number') {
      return (av - bv) * factor;
    }
    return (
      String(av).localeCompare(String(bv), undefined, { sensitivity: 'base' }) *
      factor
    );
  });
}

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

