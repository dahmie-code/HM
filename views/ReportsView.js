ReportsView.js:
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

// Format a number as USD currency.
function usd(value) {
  return (Number(value) || 0).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
  });
}

// Resolve the cubic-inch volume of a single Uline bin model.
function binVolume(binKey) {
  const bin = ULINE_BINS[binKey];
  if (!bin) return 0;
  return (Number(bin.length) || 0) * (Number(bin.width) || 0) * (Number(bin.height) || 0);
}

// Resolve a friendly category label for a storage zone code.
function zoneLabel(zoneKey) {
  const zone = ZONE_METRICS[zoneKey];
  return zone ? zone.description : `Zone ${zoneKey || '\u2014'}`;
}

// Resolve a zone accent hex for swatches / progress bars.
function zoneHex(zoneKey) {
  const zone = ZONE_METRICS[zoneKey];
  return zone ? zone.hex : '#64748b';
}

// ---- Metric computation -----------------------------------------------------

// 1. Total estimated inventory currency value, broken down by core category
//    (storage zone). Value per line = quantity * unitCost.
function computeValueByCategory(supplies) {
  const byZone = new Map();
  let grandTotal = 0;

  for (const item of supplies) {
    const value = (Number(item.quantity) || 0) * (Number(item.unitCost) || 0);
    grandTotal += value;
    const key = item.zone || 'UNZONED';
    const prev = byZone.get(key) || { zone: key, value: 0, lines: 0 };
    prev.value += value;
    prev.lines += 1;
    byZone.set(key, prev);
  }

  const rows = [...byZone.values()]
    .map((r) => ({
      ...r,
      label: zoneLabel(r.zone),
      hex: zoneHex(r.zone),
      share: grandTotal > 0 ? (r.value / grandTotal) * 100 : 0,
    }))
    .sort((a, b) => b.value - a.value);

  return { rows, grandTotal };
}

// 2. Storage zone volume share. Each line occupies one bin of its assigned
//    model; volume per zone is summed and expressed as a percentage of the
//    total allocated bin volume across the storage.
function computeVolumeByZone(supplies) {
  const byZone = new Map();
  let totalVolume = 0;

  for (const item of supplies) {
    const volume = binVolume(item.binSize);
    totalVolume += volume;
    const key = item.zone || 'UNZONED';
    const prev = byZone.get(key) || { zone: key, volume: 0, bins: 0 };
    prev.volume += volume;
    prev.bins += 1;
    byZone.set(key, prev);
  }

  const rows = [...byZone.values()]
    .map((r) => ({
      ...r,
      label: zoneLabel(r.zone),
      hex: zoneHex(r.zone),
      share: totalVolume > 0 ? (r.volume / totalVolume) * 100 : 0,
    }))
    .sort((a, b) => b.volume - a.volume);

  return { rows, totalVolume };
}

// 3. Highest-velocity item types, ranked by expected monthly consumption.
function computeTopVelocity(supplies, limit = 5) {
  return [...supplies]
    .map((item) => ({
      id: item.id,
      name: item.name,
      zone: item.zone,
      label: zoneLabel(item.zone),
      hex: zoneHex(item.zone),
      monthlyUse: Number(item.monthlyUse) || 0,
      quantity: Number(item.quantity) || 0,
    }))
    .filter((item) => item.monthlyUse > 0)
    .sort((a, b) => b.monthlyUse - a.monthlyUse)
    .slice(0, limit);
}

// ---- Section renderers ------------------------------------------------------

function panelShell(title, subtitle, badge, bodyHtml) {
  return `
    <section
      aria-label="${esc(title)}"
      class="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
    >
      <header class="flex items-start justify-between gap-3 border-b border-slate-100 bg-slate-50 px-5 py-4">
        <div>
          <h2 class="text-base font-bold text-slate-800">${esc(title)}</h2>
          <p class="mt-1 text-xs font-medium text-slate-500">${esc(subtitle)}</p>
        </div>
        ${badge ? `<span class="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-slate-500">${esc(badge)}</span>` : ''}
      </header>
      <div class="flex-1 px-5 py-5">
        ${bodyHtml}
      </div>
    </section>
  `;
}

// A horizontal labelled progress meter row (used by value & volume panels).
function meterRow({ label, hex, primary, share, hint }) {
  const pct = Math.max(0, Math.min(100, Number(share) || 0));
  return `
    <li class="space-y-1.5">
      <div class="flex items-baseline justify-between gap-3">
        <div class="flex min-w-0 items-center gap-2">
          <span class="h-3 w-3 flex-none rounded-sm" style="background-color: ${esc(hex)}"></span>
          <span class="truncate text-sm font-semibold text-slate-700">${esc(label)}</span>
          ${hint ? `<span class="flex-none text-xs font-medium text-slate-400">${esc(hint)}</span>` : ''}
        </div>
        <span class="flex-none text-sm font-black text-slate-900">${esc(primary)}</span>
      </div>
      <div class="h-2.5 w-full overflow-hidden rounded-full bg-slate-100" role="img" aria-label="${esc(pct.toFixed(1))}% share">
        <span class="block h-full rounded-full" style="width: ${pct.toFixed(2)}%; background-color: ${esc(hex)}"></span>
      </div>
      <p class="text-right text-xs font-medium text-slate-400">${esc(pct.toFixed(1))}% of total</p>
    </li>
  `;
}

function emptyState(message) {
  return `<p class="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-400">${esc(message)}</p>`;
}

function renderValuePanel({ rows, grandTotal }) {
  const body = rows.length
    ? `
      <div class="mb-5 rounded-lg bg-slate-900 px-4 py-3 text-white">
        <p class="text-xs font-semibold uppercase tracking-wide text-slate-300">Total Estimated Inventory Value</p>
        <p class="mt-1 text-3xl font-black leading-none">${esc(usd(grandTotal))}</p>
      </div>
      <ul class="space-y-4">
        ${rows
          .map((r) =>
            meterRow({
              label: r.label,
              hex: r.hex,
              primary: usd(r.value),
              share: r.share,
              hint: `${r.lines} line${r.lines === 1 ? '' : 's'}`,
            }),
          )
          .join('')}
      </ul>
    `
    : emptyState('No supply lines available to value.');

  return panelShell(
    'Estimated Inventory Value',
    'Total currency value (quantity \u00d7 unit cost) by core category.',
    'By Category',
    body,
  );
}

function renderVolumePanel({ rows, totalVolume }) {
  const body = rows.length
    ? `
      <div class="mb-5 rounded-lg bg-slate-100 px-4 py-3">
        <p class="text-xs font-semibold uppercase tracking-wide text-slate-500">Total Allocated Bin Volume</p>
        <p class="mt-1 text-2xl font-black leading-none text-slate-900">${esc(totalVolume.toLocaleString())} in&sup3;</p>
      </div>
      <ul class="space-y-4">
        ${rows
          .map((r) =>
            meterRow({
              label: r.label,
              hex: r.hex,
              primary: `${r.volume.toLocaleString()} in\u00b3`,
              share: r.share,
              hint: `${r.bins} bin${r.bins === 1 ? '' : 's'}`,
            }),
          )
          .join('')}
      </ul>
    `
    : emptyState('No bin allocations available to measure.');

  return panelShell(
    'Storage Zone Volume Share',
    'Percentage of total physical bin volume consumed per zone.',
    'By Volume',
    body,
  );
}

function renderVelocityPanel(rows) {
  const max = rows.length ? rows[0].monthlyUse : 0;
  const body = rows.length
    ? `
      <ol class="space-y-3">
        ${rows
          .map((r, i) => {
            const pct = max > 0 ? (r.monthlyUse / max) * 100 : 0;
            return `
              <li class="flex items-center gap-3">
                <span class="flex h-7 w-7 flex-none items-center justify-center rounded-md bg-slate-900 text-xs font-black text-white">${esc(i + 1)}</span>
                <div class="min-w-0 flex-1">
                  <div class="flex items-baseline justify-between gap-3">
                    <span class="truncate text-sm font-semibold text-slate-800">${esc(r.name)}</span>
                    <span class="flex-none text-sm font-black text-slate-900">${esc(r.monthlyUse.toLocaleString())}<span class="text-xs font-medium text-slate-400">/mo</span></span>
                  </div>
                  <div class="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <span class="block h-full rounded-full" style="width: ${pct.toFixed(2)}%; background-color: ${esc(r.hex)}"></span>
                  </div>
                  <p class="mt-0.5 text-xs font-medium text-slate-400">${esc(r.label)} \u00b7 ${esc(r.quantity.toLocaleString())} on hand</p>
                </div>
              </li>
            `;
          })
          .join('')}
      </ol>
    `
    : emptyState('No consumption history to rank yet.');

  return panelShell(
    'Highest-Velocity Item Types',
    'Items ranked by expected monthly turnover.',
    'Top Movers',
    body,
  );
}

// The high-contrast export action. Hooks into the client browser download
// pipeline via the [data-report-export="csv"] delegated handler in app.js.
function renderExportBar(supplyCount) {
  return `
    <section
      aria-label="Export controls"
      class="flex flex-col items-start justify-between gap-4 rounded-xl border border-slate-700 bg-slate-900 px-5 py-5 shadow-sm sm:flex-row sm:items-center"
    >
      <div>
        <h2 class="text-base font-bold text-white">Comprehensive Data Log</h2>
        <p class="mt-1 text-sm text-slate-300">
          Download the full ${esc(supplyCount)}-line inventory and metrics snapshot as a CSV file.
        </p>
      </div>
      <button
        type="button"
        data-report-export="csv"
        class="inline-flex flex-none items-center gap-2 rounded-lg bg-white px-5 py-3 text-sm font-black uppercase tracking-wide text-slate-900 shadow-sm transition hover:bg-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-300 focus:ring-offset-2 focus:ring-offset-slate-900"
      >
        <span aria-hidden="true">&#8595;</span>
        Export Comprehensive CSV Data Log
      </button>
    </section>
  `;
}

// ---- Default export ---------------------------------------------------------

export default function ReportsView(state = {}) {
  const supplies = Array.isArray(state.supplies) ? state.supplies : [];

  const valueMetrics = computeValueByCategory(supplies);
  const volumeMetrics = computeVolumeByZone(supplies);
  const velocityRows = computeTopVelocity(supplies);

  return `
    <div class="space-y-6">
      <header>
        <h1 class="text-2xl font-bold text-slate-900">Reports &amp; Analytics</h1>
        <p class="mt-1 text-sm text-slate-500">
          Estimated value, storage volume distribution, and turnover velocity across the clinic inventory.
        </p>
      </header>

      ${renderExportBar(supplies.length)}

      <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
        ${renderValuePanel(valueMetrics)}
        ${renderVolumePanel(volumeMetrics)}
      </div>

      ${renderVelocityPanel(velocityRows)}
    </div>
  `;
}