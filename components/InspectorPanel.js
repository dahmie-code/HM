InspectorPanel.js:
import { ULINE_BINS, ZONE_METRICS } from '../data/LocationData.js';

// ---- Small presentation helpers ---------------------------------------------

// Escape a raw value for safe interpolation into the HTML string.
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

// Render one labelled metadata field as a definition row.
function field(label, valueHtml) {
  return `
    <div class="flex items-start justify-between gap-4 py-2.5">
      <dt class="text-xs font-semibold uppercase tracking-wide text-slate-500">${esc(label)}</dt>
      <dd class="text-right text-sm font-medium text-slate-800">${valueHtml}</dd>
    </div>
  `;
}

// ---- Use-log velocity -------------------------------------------------------

// Derive historical use velocity from the transaction logs for a given supply.
// Velocity here = average dispensed units per 30-day window across the
// observed log span, plus raw dispense totals for context.
export function computeVelocity(item, logs = []) {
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

// ---- Empty state ------------------------------------------------------------

function emptyBody() {
  return `
    <div class="flex h-full flex-col items-center justify-center px-6 text-center">
      <div class="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-2xl text-slate-400">
        &#9432;
      </div>
      <p class="text-sm font-semibold text-slate-600">No item selected</p>
      <p class="mt-1 text-xs text-slate-400">
        Click any inventory row to inspect its supplier, storage bin, dimensions,
        expiration, and use velocity.
      </p>
    </div>
  `;
}

// ---- Populated body ---------------------------------------------------------

function detailBody(item, logs) {
  const bin = ULINE_BINS[item.binSize] || null;
  const zone = ZONE_METRICS[item.zone] || null;
  const velocity = computeVelocity(item, logs);

  const binHtml = bin
    ? `${esc(bin.label)} <span class="text-slate-400">(${esc(bin.sku)})</span>`
    : `<span class="text-slate-400">Unclassified</span>`;

  const dimsHtml = bin
    ? `${esc(bin.dims)}`
    : `<span class="text-slate-400">&mdash;</span>`;

  const zoneHtml = zone
    ? `<span class="inline-flex items-center gap-1.5">
         <span class="inline-block h-2.5 w-2.5 rounded-full" style="background:${esc(zone.hex)}"></span>
         Zone ${esc(zone.zone)} &middot; ${esc(zone.description)}
       </span>`
    : `<span class="text-slate-400">&mdash;</span>`;

  const expiryHtml = item.expiryTrack
    ? fmtDate(item.expiryDate)
    : `<span class="text-slate-400">Not tracked</span>`;

  return `
    <div class="px-5 pb-6">
      <div class="border-b border-slate-100 pb-4">
        <p class="text-xs font-mono text-sky-600">${esc(item.id)}</p>
        <h3 class="mt-0.5 text-lg font-bold leading-snug text-slate-900">${esc(item.name)}</h3>
        <p class="mt-1 text-xs font-medium text-slate-500">${esc(item.pool)}</p>
      </div>

      <dl class="divide-y divide-slate-100">
        ${field('Supplier', esc(item.supplier))}
        ${field('Uline Bin', binHtml)}
        ${field('Physical Dimensions', dimsHtml)}
        ${field('Storage Room Zone', zoneHtml)}
        ${field('Expiration Date', expiryHtml)}
        ${field('On Hand', `${esc(item.quantity)} units`)}
        ${field('Reorder Level', `${esc(item.reorderLevel)} units`)}
      </dl>

      <div class="mt-4 rounded-lg bg-slate-50 p-4 ring-1 ring-slate-100">
        <p class="text-xs font-semibold uppercase tracking-wide text-slate-500">Use-Log Velocity</p>
        <div class="mt-2 flex items-baseline gap-2">
          <span class="text-2xl font-bold text-sky-700">${velocity.perMonth}</span>
          <span class="text-xs font-medium text-slate-500">units / month (historical)</span>
        </div>
        <div class="mt-2 grid grid-cols-3 gap-2 text-center">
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

// ---- Panel shell ------------------------------------------------------------

// Render the slide-out inspector panel.
//   options.item : supply record | null
//   options.logs : transaction log array
//   options.open : boolean - slide into view when true
export function InspectorPanel({ item = null, logs = [], open = false } = {}) {
  const slide = open ? 'translate-x-0' : 'translate-x-full';
  const body = item ? detailBody(item, logs) : emptyBody();

  return `
    <aside
      data-inspector
      aria-hidden="${open ? 'false' : 'true'}"
      class="fixed inset-y-0 right-0 z-40 flex w-full max-w-sm transform flex-col bg-white shadow-2xl ring-1 ring-slate-200 transition-transform duration-300 ease-in-out ${slide}"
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
      <div class="flex-1 overflow-y-auto pt-4">
        ${body}
      </div>
    </aside>
  `;
}

export default InspectorPanel;


