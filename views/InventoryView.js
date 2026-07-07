InventoryView.js:
import { ULINE_BINS, ZONE_METRICS } from '../data/LocationData.js';

// ---- Helpers ----------------------------------------------------------------

// HTML-escape any interpolated value to keep the template injection-safe.
function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case '&': return '&amp;';
      case '<': return '&lt;';
      case '>': return '&gt;';
      case '"': return '&quot;';
      default: return '&#39;';
    }
  });
}

// Resolve the raw expiration value for a record. The canonical schema field is
// `expiryDate`, but we also accept an `expiration_date` alias if present so the
// view stays resilient to either naming. Untracked lots are represented as
// either null/undefined or the literal sentinel "N/A".
function rawExpiration(item) {
  const value = item.expiration_date ?? item.expiryDate ?? null;
  return value;
}

// True when an item has an active, real expiration date we should surface.
// Requires `expiryTrack` to be on AND a concrete date that is not the "N/A"
// sentinel (and not null/empty).
function hasActiveExpiration(item) {
  if (!item.expiryTrack) return false;
  const value = rawExpiration(item);
  if (value == null) return false;
  const str = String(value).trim();
  if (str === '' || str.toUpperCase() === 'N/A') return false;
  return true;
}

// Format an ISO date string as a friendly local date, or an em dash if absent.
function fmtDate(iso) {
  if (!iso) return '&mdash;';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return esc(iso);
  return d.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

// ---- Status badge mapping ---------------------------------------------------

// Derive the stock health status for a supply record.
//   OUT     : zero units on hand
//   LOW     : at or below the reorder threshold
//   HEALTHY : comfortably above the reorder threshold
function statusFor(item) {
  const qty = Number(item.quantity) || 0;
  const reorder = Number(item.reorderLevel) || 0;
  if (qty <= 0) return 'OUT';
  if (qty <= reorder) return 'LOW';
  return 'HEALTHY';
}

// Tailwind treatments per status, mapped cleanly onto the shared palette.
const STATUS_STYLES = {
  HEALTHY: { label: 'Healthy', chip: 'bg-emerald-50 text-emerald-700 ring-emerald-200', dot: 'bg-emerald-500' },
  LOW: { label: 'Low Stock', chip: 'bg-amber-50 text-amber-700 ring-amber-200', dot: 'bg-amber-500' },
  OUT: { label: 'Out of Stock', chip: 'bg-rose-50 text-rose-700 ring-rose-200', dot: 'bg-rose-500' },
};

function statusBadge(item) {
  const s = STATUS_STYLES[statusFor(item)] || STATUS_STYLES.HEALTHY;
  return `
    <span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold uppercase tracking-wide ring-1 ${s.chip}">
      <span class="h-1.5 w-1.5 rounded-full ${s.dot}" aria-hidden="true"></span>${s.label}
    </span>
  `;
}

// ---- Expiration cell --------------------------------------------------------

// Render the explicit "Expiration" column cell for a row. Items with an active
// expiration date get a high-visibility font-mono block. Critical standby items
// (infrequent: true) that are expiring soon are wrapped in a soft red text
// badge (text-red-600 font-bold) so staff can spot at-risk emergency stock.
function expirationCell(item) {
  if (!hasActiveExpiration(item)) {
    return `<span class="text-sm text-slate-400">N/A</span>`;
  }

  const dateLabel = fmtDate(rawExpiration(item));
  
  // Calculate day difference using stable UTC boundaries
  const expiry = new Date(rawExpiration(item));
  const today = new Date();
  const MS_PER_DAY = 1000 * 60 * 60 * 24;
  const startOfDay = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const days = Math.round((startOfDay(expiry) - startOfDay(today)) / MS_PER_DAY);

  const isCriticalStandby = item.infrequent === true;
  const isExpiringSoon = days <= 90;

  // Only highlight red if it's both emergency stock AND actually expiring soon
  if (isCriticalStandby && isExpiringSoon) {
    return `
      <span class="inline-flex items-center rounded-md bg-red-50 px-2 py-1 font-mono text-xs font-bold text-red-600 ring-1 ring-red-200">
        ${dateLabel}
      </span>
    `;
  }

  return `
    <span class="inline-flex items-center rounded-md bg-slate-100 px-2 py-1 font-mono text-xs font-semibold text-slate-700 ring-1 ring-slate-200">
      ${dateLabel}
    </span>
  `;
}

// ---- Category filter tabs ---------------------------------------------------

// Category tabs map onto supply record fields:
//   all      : every item
//   standard : routine items (not FIFO-mandated, not standby-critical)
//   fifo     : items under strict First-In-First-Out rotation
//   standby  : low-frequency / high-criticality emergency standby items
//   expiring : items actively tracking a real (non-"N/A") expiration date
export const INVENTORY_CATEGORIES = [
  { key: 'all', label: 'All' },
  { key: 'standard', label: 'Standard' },
  { key: 'fifo', label: 'FIFO Mandated' },
  { key: 'standby', label: 'Standby Critical Care' },
  { key: 'expiring', label: '\u26A0\uFE0F Expiring Soon' },
];

// Match a single supply against a category key.
function inCategory(item, category) {
  switch (category) {
    case 'standard': 
      return !item.fifo && !item.infrequent;
    case 'fifo': 
      return item.fifo === true;
    case 'standby': 
      return item.infrequent === true;
    case 'expiring': {
      if (!hasActiveExpiration(item)) return false;

      const expiry = new Date(rawExpiration(item));
      if (Number.isNaN(expiry.getTime())) return false;

      // Compare on calendar-day boundaries (midnight-to-midnight) so the
      // 90-day window is stable regardless of the current time of day and
      // so an item expiring exactly on day 90 is included consistently.
      const MS_PER_DAY = 1000 * 60 * 60 * 24;
      const startOfDay = (d) =>
        Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());

      const now = new Date();
      const days = Math.round(
        (startOfDay(expiry) - startOfDay(now)) / MS_PER_DAY,
      );

      // Surface items expiring within the next 90 days, inclusive, as well as
      // items that have already expired (days < 0).
      return days <= 90;
    }
    case 'all':
    default: 
      return true;
  }
}

function categoryTab(cat, activeCategory) {
  const isActive = cat.key === activeCategory;
  const base =
    'rounded-md px-3.5 py-2 text-sm font-semibold transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-sky-500';
  const state = isActive
    ? 'bg-sky-600 text-white shadow-sm'
    : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 hover:text-slate-900';
  return `
    <button
      type="button"
      data-inventory-category="${cat.key}"
      aria-pressed="${isActive ? 'true' : 'false'}"
      class="${base} ${state}"
    >${esc(cat.label)}</button>
  `;
}

// ---- Use-log velocity -------------------------------------------------------

// Derive historical use velocity from the transaction logs for a given supply.
// Velocity = average dispensed units per 30-day window across the observed log
// span, plus raw dispense totals for context. Mirrors the inspector panel's
// computation so both surfaces agree.
function computeVelocity(item, logs = []) {
  const entries = logs.filter((l) => l.supplyId === item.id);
  const dispenses = entries.filter((l) => l.action === 'DISPENSE');

  const totalDispensed = dispenses.reduce(
    (sum, l) => sum + Math.abs(Number(l.delta) || 0),
    0,
  );

  const stamps = entries
    .map((l) => new Date(l.timestamp).getTime())
    .filter((t) => !Number.isNaN(t));

  let perMonth = 0;
  if (totalDispensed > 0 && stamps.length > 0) {
    const span = Math.max(...stamps) - Math.min(...stamps);
    const months = Math.max(span / (1000 * 60 * 60 * 24 * 30), 1);
    perMonth = totalDispensed / months;
  }

  return {
    eventCount: entries.length,
    dispenseCount: dispenses.length,
    totalDispensed,
    perMonth: Math.round(perMonth * 10) / 10,
  };
}

// ---- Search + filter toolbar ------------------------------------------------

function renderToolbar(search, activeCategory) {
  const tabs = INVENTORY_CATEGORIES
    .map((cat) => categoryTab(cat, activeCategory))
    .join('');

  return `
    <section aria-label="Inventory search and filters" class="space-y-4">
      <div class="relative">
        <span class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-xl text-slate-400" aria-hidden="true">&#128269;</span>
        <input
          type="search"
          data-inventory-search
          value="${esc(search)}"
          placeholder="Search by item name or catalog code&hellip;"
          aria-label="Search inventory"
          class="w-full rounded-xl border-2 border-sky-300 bg-white py-3.5 pl-12 pr-4 text-base font-medium text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-4 focus:ring-sky-200"
        />
      </div>
      <div role="tablist" aria-label="Category filters" class="flex flex-wrap items-center gap-2">
        ${tabs}
      </div>
    </section>
  `;
}

// ---- Data table -------------------------------------------------------------

function renderRow(item, selectedId) {
  const zone = ZONE_METRICS[item.zone] || null;
  const isSelected = item.id === selectedId;

  const shelfHtml = zone
    ? `<span class="inline-flex items-center gap-1.5">
         <span class="inline-block h-2.5 w-2.5 flex-none rounded-full" style="background:${esc(zone.hex)}"></span>
         <span>Zone ${esc(zone.zone)}</span>
         <span class="text-slate-400">&middot; ${esc(zone.description)}</span>
       </span>`
    : `<span class="text-slate-400">&mdash;</span>`;

  const rowState = isSelected
    ? 'bg-sky-50 ring-1 ring-inset ring-sky-200'
    : 'hover:bg-slate-50';

  return `
    <tr
      data-inventory-row="${esc(item.id)}"
      aria-selected="${isSelected ? 'true' : 'false'}"
      tabindex="0"
      class="cursor-pointer border-b border-slate-100 transition-colors ${rowState}"
    >
      <td class="px-4 py-3.5">
        <div class="font-semibold text-slate-900">${esc(item.name)}</div>
        <div class="font-mono text-xs text-sky-600">${esc(item.id)}</div>
      </td>
      <td class="px-4 py-3.5 text-sm text-slate-600">${esc(item.pool)}</td>
      <td class="px-4 py-3.5 text-right text-sm font-bold tabular-nums text-slate-900">${esc(item.quantity)}</td>
      <td class="px-4 py-3.5">${expirationCell(item)}</td>
      <td class="px-4 py-3.5 text-sm text-slate-600">${shelfHtml}</td>
      <td class="px-4 py-3.5">${statusBadge(item)}</td>
    </tr>
  `;
}

function renderTable(rows, selectedId) {
  const body = rows.length
    ? rows.map((item) => renderRow(item, selectedId)).join('')
    : `
      <tr>
        <td colspan="6" class="px-4 py-12 text-center text-sm text-slate-400">
          No inventory items match the current search and filters.
        </td>
      </tr>
    `;

  return `
    <section aria-label="Inventory items" class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div class="overflow-x-auto">
        <table class="min-w-full border-collapse text-left">
          <thead class="border-b border-slate-200 bg-slate-50">
            <tr>
              <th scope="col" class="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Item Name / Code</th>
              <th scope="col" class="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Clinic Pool</th>
              <th scope="col" class="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">Current Quantity</th>
              <th scope="col" class="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Expiration Date</th>
              <th scope="col" class="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Shelf Address</th>
              <th scope="col" class="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Status</th>
            </tr>
          </thead>
          <tbody>
            ${body}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

// ---- Inline inspector sidebar -----------------------------------------------

// One labelled metadata field as a definition row.
function field(label, valueHtml) {
  return `
    <div class="flex items-start justify-between gap-4 py-2.5">
      <dt class="text-xs font-semibold uppercase tracking-wide text-slate-500">${esc(label)}</dt>
      <dd class="text-right text-sm font-medium text-slate-800">${valueHtml}</dd>
    </div>
  `;
}

// A single horizontal dimensions bar (length / width / height) scaled to the
// largest dimension across the bin for a compact at-a-glance chart.
function dimsChart(bin) {
  if (!bin) {
    return `<p class="text-sm text-slate-400">No dimension data available.</p>`;
  }
  const rows = [
    { label: 'Length', value: bin.length, color: 'bg-sky-500' },
    { label: 'Width', value: bin.width, color: 'bg-indigo-500' },
    { label: 'Height', value: bin.height, color: 'bg-violet-500' },
  ];
  const max = Math.max(bin.length, bin.width, bin.height) || 1;

  const bars = rows.map((r) => {
    const pct = Math.max(4, Math.round((Number(r.value) / max) * 100));
    return `
      <div class="flex items-center gap-3">
        <span class="w-14 flex-none text-xs font-semibold text-slate-500">${esc(r.label)}</span>
        <div class="h-3 flex-1 overflow-hidden rounded-full bg-slate-100">
          <div class="h-full rounded-full ${r.color}" style="width:${pct}%"></div>
        </div>
        <span class="w-12 flex-none text-right text-xs font-bold tabular-nums text-slate-700">${esc(r.value)}"</span>
      </div>
    `;
  }).join('');

  return `
    <div class="space-y-2">
      ${bars}
      <p class="pt-1 text-xs font-medium text-slate-400">Overall: ${esc(bin.dims)}</p>
    </div>
  `;
}

function inspectorBody(item, logs) {
  const bin = ULINE_BINS[item.binSize] || null;
  const zone = ZONE_METRICS[item.zone] || null;
  const velocity = computeVelocity(item, logs);

  const binHtml = bin
    ? `${esc(bin.label)} <span class="text-slate-400">(${esc(bin.sku)})</span>`
    : `<span class="text-slate-400">Unclassified</span>`;

  const zoneHtml = zone
    ? `<span class="inline-flex items-center gap-1.5">
         <span class="inline-block h-2.5 w-2.5 rounded-full" style="background:${esc(zone.hex)}"></span>
         Zone ${esc(zone.zone)} &middot; ${esc(zone.description)}
       </span>`
    : `<span class="text-slate-400">&mdash;</span>`;

  const expiryHtml = hasActiveExpiration(item)
    ? `<span class="font-mono ${item.infrequent === true ? 'text-red-600 font-bold' : ''}">${fmtDate(rawExpiration(item))}</span>`
    : `<span class="text-slate-400">Not tracked</span>`;

  return `
    <div class="space-y-6 px-5 pb-6 pt-4">
      <div class="border-b border-slate-100 pb-4">
        <p class="font-mono text-xs text-sky-600">${esc(item.id)}</p>
        <h3 class="mt-0.5 text-lg font-bold leading-snug text-slate-900">${esc(item.name)}</h3>
        <p class="mt-1 text-xs font-medium text-slate-500">${esc(item.pool)}</p>
      </div>

      <div>
        <p class="mb-1 text-xs font-bold uppercase tracking-wide text-slate-400">Supplier Data</p>
        <dl class="divide-y divide-slate-100">
          ${field('Supplier', esc(item.supplier))}
          ${field('Storage Room Zone', zoneHtml)}
          ${field('Expiration Date', expiryHtml)}
          ${field('Unit Cost', `$${esc((Number(item.unitCost) || 0).toFixed(2))}`)}
        </dl>
      </div>

      <div>
        <p class="mb-1 text-xs font-bold uppercase tracking-wide text-slate-400">Uline Hardware Model</p>
        <dl class="divide-y divide-slate-100">
          ${field('Bin Model', binHtml)}
          ${field('Catalog SKU', bin ? esc(bin.sku) : '<span class="text-slate-400">&mdash;</span>')}
        </dl>
      </div>

      <div>
        <p class="mb-2 text-xs font-bold uppercase tracking-wide text-slate-400">Dimensions Chart</p>
        ${dimsChart(bin)}
      </div>

      <div class="rounded-lg bg-slate-50 p-4 ring-1 ring-slate-100">
        <p class="text-xs font-semibold uppercase tracking-wide text-slate-500">Transaction Velocity</p>
        <div class="mt-2 flex items-baseline gap-2">
          <span class="text-2xl font-bold text-sky-700">${velocity.perMonth}</span>
          <span class="text-xs font-medium text-slate-500">units / month (historical)</span>
        </div>
        <div class="mt-3 grid grid-cols-3 gap-2 text-center">
          <div>
            <p class="text-sm font-bold text-slate-800">${velocity.eventCount}</p>
            <p class="text-[10px] uppercase tracking-wide text-slate-400">Log Events</p>
          </div>
          <div>
            <p class="text-sm font-bold text-slate-800">${velocity.dispenseCount}</p>
            <p class="text-[10px] uppercase tracking-wide text-slate-400">Dispenses</p>
          </div>
          <div>
            <p class="text-sm font-bold text-slate-800">${velocity.totalDispensed}</p>
            <p class="text-[10px] uppercase tracking-wide text-slate-400">Units Out</p>
          </div>
        </div>
      </div>
    </div>
  `;
}

// ---- Default export ---------------------------------------------------------

export default function InventoryView(state = {}) {
  const supplies = Array.isArray(state.supplies) ? state.supplies : [];
  const logs = Array.isArray(state.logs) ? state.logs : [];
  const search = typeof state.search === 'string' ? state.search : '';
  const category = typeof state.category === 'string' ? state.category : 'all';
  const selectedId = state.selectedId ?? null;

  // Apply text search then category filter (both pure, non-mutating).
  const term = search.trim().toLowerCase();
  const rows = supplies.filter((item) => {
    const matchesTerm =
      !term ||
      String(item.name ?? '').toLowerCase().includes(term) ||
      String(item.id ?? '').toLowerCase().includes(term);
    return matchesTerm && inCategory(item, category);
  });

  const selectedItem = selectedId
    ? supplies.find((item) => item.id === selectedId) || null
    : null;
  const hasSelection = Boolean(selectedItem);

  // Split-pane layout: the table flexes wider; the inspector expands inline
  // only when an item is selected.
  const tablePane = hasSelection ? 'lg:w-2/3' : 'w-full';

  const sidebar = hasSelection
    ? `
      <aside
        data-inventory-inspector
        aria-label="Item inspector"
        class="w-full flex-none rounded-xl border border-slate-200 bg-white shadow-sm lg:w-1/3"
      >
        <div class="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-4">
          <h2 class="text-sm font-bold uppercase tracking-wide text-slate-700">Item Inspector</h2>
          <button
            type="button"
            data-inspector-close
            aria-label="Close inspector"
            class="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-200 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500"
          >&times;</button>
        </div>
        ${inspectorBody(selectedItem, logs)}
      </aside>
    `
    : '';

  return `
    <div class="space-y-6">
      <header>
        <h1 class="text-2xl font-bold text-slate-900">Inventory</h1>
        <p class="mt-1 text-sm text-slate-500">
          Search, filter, and inspect every tracked clinic supply line.
        </p>
      </header>

      ${renderToolbar(search, category)}

      <div class="flex flex-col gap-6 lg:flex-row lg:items-start">
        <div class="${tablePane}">
          ${renderTable(rows, selectedId)}
        </div>
        ${sidebar}
      </div>
    </div>
  `;
}