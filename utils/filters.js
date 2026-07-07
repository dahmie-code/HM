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
