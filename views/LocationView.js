LocationView.js:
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

// Physical rack assignment: which zones live on which side of the floor, and
// in what stacked order, sourced from the image_91c997.png geometry.
const RACK_LAYOUT = {
  left: {
    title: 'Left-Side Wire Rack Framing',
    subtitle: 'Open wire shelving',
    zones: ['B', 'C', 'G'],
  },
  right: {
    title: 'Right-Side Metal Rack Framing',
    subtitle: 'Enclosed metal shelving',
    zones: ['E', 'F', 'H'],
  },
};

// Pick a readable text color for a zone box given its background hex. The
// designated palette uses blue/yellow/green/black; only the yellow zones need
// dark ink for contrast.
function inkFor(zone) {
  return zone.color === 'Yellow' ? '#1e293b' : '#ffffff';
}

// Group supply records by storage zone for fast per-zone lookups.
function indexByZone(supplies) {
  const map = new Map();
  for (const item of supplies) {
    if (!map.has(item.zone)) map.set(item.zone, []);
    map.get(item.zone).push(item);
  }
  return map;
}

// ---- Rack zone box ----------------------------------------------------------

// One interactive target box on a rack. Surfaces the zone code, functional
// description, designated color swatch, and a live occupancy summary derived
// from the supplies parked at that coordinate.
function renderZoneBox(zoneCode, byZone) {
  const zone = ZONE_METRICS[zoneCode];
  if (!zone) return '';

  const items = byZone.get(zoneCode) || [];
  const lineCount = items.length;
  const totalUnits = items.reduce((sum, it) => sum + (Number(it.quantity) || 0), 0);
  const ink = inkFor(zone);

  return `
    <button
      type="button"
      data-location-zone="${esc(zone.zone)}"
      aria-label="Open spatial audit for Zone ${esc(zone.zone)} - ${esc(zone.description)}"
      class="group relative block w-full overflow-hidden rounded-lg p-4 text-left shadow-md ring-1 ring-black/10 transition hover:-translate-y-0.5 hover:shadow-xl focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-sky-500"
      style="background:${esc(zone.hex)};color:${esc(ink)}"
    >
      <div class="flex items-start justify-between gap-3">
        <div>
          <p class="text-[10px] font-semibold uppercase tracking-widest opacity-80">Zone</p>
          <p class="text-3xl font-black leading-none">${esc(zone.zone)}</p>
        </div>
        <span class="rounded-full bg-black/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide">${esc(zone.color)}</span>
      </div>
      <p class="mt-3 text-sm font-bold leading-tight">${esc(zone.description)}</p>
      <div class="mt-3 flex items-center gap-3 text-xs font-semibold opacity-90">
        <span>${esc(lineCount)} line${lineCount === 1 ? '' : 's'}</span>
        <span aria-hidden="true">&middot;</span>
        <span>${esc(totalUnits)} units</span>
      </div>
      <span class="pointer-events-none absolute bottom-2 right-3 text-[10px] font-semibold uppercase tracking-wide opacity-0 transition-opacity group-hover:opacity-80">Audit &rarr;</span>
    </button>
  `;
}

// One physical rack frame holding its stacked zone boxes.
function renderRack(side, byZone) {
  const frame = RACK_LAYOUT[side];
  const boxes = frame.zones.map((z) => renderZoneBox(z, byZone)).join('');
  const isWire = side === 'left';

  // Wire framing gets a dashed lattice; metal framing gets a solid heavy frame.
  const frameClass = isWire
    ? 'border-2 border-dashed border-slate-400 bg-slate-50'
    : 'border-2 border-slate-700 bg-slate-100';

  return `
    <section
      aria-label="${esc(frame.title)}"
      class="flex flex-col rounded-xl ${frameClass} p-4 shadow-inner"
    >
      <header class="mb-4 flex items-center justify-between border-b border-slate-300 pb-3">
        <div>
          <h2 class="text-sm font-bold uppercase tracking-wide text-slate-700">${esc(frame.title)}</h2>
          <p class="text-xs font-medium text-slate-500">${esc(frame.subtitle)}</p>
        </div>
        <span class="flex h-8 w-8 items-center justify-center rounded-md bg-slate-700 text-xs font-black text-white" aria-hidden="true">
          ${isWire ? '&#9783;' : '&#9608;'}
        </span>
      </header>
      <div class="grid flex-1 grid-cols-1 gap-4">
        ${boxes}
      </div>
    </section>
  `;
}

// ---- Bottom Uline bin reference chart ---------------------------------------

// The raw catalog measurement table, ordered by SKU (S-13396 -> S-15647).
function renderBinReference() {
  const bins = Object.values(ULINE_BINS).sort((a, b) =>
    String(a.sku).localeCompare(String(b.sku), undefined, { numeric: true }),
  );

  const maxDim = bins.reduce(
    (m, b) => Math.max(m, Number(b.length) || 0, Number(b.width) || 0, Number(b.height) || 0),
    1,
  );

  const rows = bins
    .map((bin) => {
      const lPct = Math.max(4, Math.round((Number(bin.length) / maxDim) * 100));
      const wPct = Math.max(4, Math.round((Number(bin.width) / maxDim) * 100));
      const hPct = Math.max(4, Math.round((Number(bin.height) / maxDim) * 100));
      return `
        <tr class="border-b border-slate-100 last:border-0">
          <td class="px-4 py-3 font-mono text-xs font-bold text-sky-700">${esc(bin.sku)}</td>
          <td class="px-4 py-3 text-sm font-semibold text-slate-800">${esc(bin.label)}</td>
          <td class="px-4 py-3 text-sm tabular-nums text-slate-700">${esc(bin.dims)}</td>
          <td class="px-4 py-3">
            <div class="space-y-1">
              <div class="flex items-center gap-2">
                <span class="w-12 flex-none text-[10px] font-semibold uppercase text-slate-400">Len</span>
                <div class="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"><div class="h-full rounded-full bg-sky-500" style="width:${lPct}%"></div></div>
                <span class="w-10 flex-none text-right text-[10px] font-bold tabular-nums text-slate-600">${esc(bin.length)}"</span>
              </div>
              <div class="flex items-center gap-2">
                <span class="w-12 flex-none text-[10px] font-semibold uppercase text-slate-400">Wid</span>
                <div class="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"><div class="h-full rounded-full bg-indigo-500" style="width:${wPct}%"></div></div>
                <span class="w-10 flex-none text-right text-[10px] font-bold tabular-nums text-slate-600">${esc(bin.width)}"</span>
              </div>
              <div class="flex items-center gap-2">
                <span class="w-12 flex-none text-[10px] font-semibold uppercase text-slate-400">Hgt</span>
                <div class="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"><div class="h-full rounded-full bg-violet-500" style="width:${hPct}%"></div></div>
                <span class="w-10 flex-none text-right text-[10px] font-bold tabular-nums text-slate-600">${esc(bin.height)}"</span>
              </div>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');

  return `
    <section aria-label="Uline bin dimension reference" class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <header class="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-5 py-4">
        <div>
          <h2 class="text-base font-bold text-slate-800">Uline Bin Dimension Reference</h2>
          <p class="text-xs font-medium text-slate-500">Raw catalog measurements &middot; S-13396 through S-15647</p>
        </div>
        <span class="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Length &times; Width &times; Height</span>
      </header>
      <div class="overflow-x-auto">
        <table class="min-w-full border-collapse text-left">
          <thead class="border-b border-slate-200 bg-slate-50">
            <tr>
              <th scope="col" class="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">SKU</th>
              <th scope="col" class="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Bin Model</th>
              <th scope="col" class="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Dimensions</th>
              <th scope="col" class="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Relative Scale</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </section>
  `;
}

// ---- Spatial audit modal ----------------------------------------------------

// One audited supply line within the modal, listing item identity, bin model,
// and the absolute on-hand supply amount parked at the coordinate.
function renderAuditLine(item) {
  const bin = ULINE_BINS[item.binSize] || null;
  const binHtml = bin
    ? `${esc(bin.label)} <span class="text-slate-400">(${esc(bin.sku)} &middot; ${esc(bin.dims)})</span>`
    : `<span class="text-slate-400">Unclassified</span>`;

  return `
    <tr class="border-b border-slate-100 last:border-0">
      <td class="px-4 py-3">
        <div class="font-semibold text-slate-900">${esc(item.name)}</div>
        <div class="font-mono text-xs text-sky-600">${esc(item.id)}</div>
      </td>
      <td class="px-4 py-3 text-sm text-slate-600">${esc(item.pool)}</td>
      <td class="px-4 py-3 text-sm text-slate-600">${binHtml}</td>
      <td class="px-4 py-3 text-right text-sm font-black tabular-nums text-slate-900">${esc(Number(item.quantity) || 0)}</td>
    </tr>
  `;
}

// The detailed modal overlay pane for a single zone coordinate. Renders an
// absolute spatial audit of every item and supply amount at that zone.
function renderAuditModal(zoneCode, byZone) {
  const zone = ZONE_METRICS[zoneCode];
  if (!zone) return '';

  const items = byZone.get(zoneCode) || [];
  const totalUnits = items.reduce((sum, it) => sum + (Number(it.quantity) || 0), 0);
  const totalValue = items.reduce(
    (sum, it) => sum + (Number(it.quantity) || 0) * (Number(it.unitCost) || 0),
    0,
  );
  const ink = inkFor(zone);

  const body = items.length
    ? `
      <div class="overflow-x-auto">
        <table class="min-w-full border-collapse text-left">
          <thead class="border-b border-slate-200 bg-slate-50">
            <tr>
              <th scope="col" class="px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Item / Code</th>
              <th scope="col" class="px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Clinic Pool</th>
              <th scope="col" class="px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Uline Bin</th>
              <th scope="col" class="px-4 py-2.5 text-right text-xs font-semibold uppercase tracking-wide text-slate-500">Supply Amount</th>
            </tr>
          </thead>
          <tbody>${items.map(renderAuditLine).join('')}</tbody>
        </table>
      </div>
    `
    : `
      <div class="px-4 py-12 text-center">
        <div class="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-2xl text-slate-400">&#9432;</div>
        <p class="text-sm font-semibold text-slate-600">No items parked at this coordinate</p>
        <p class="mt-1 text-xs text-slate-400">Zone ${esc(zone.zone)} currently holds no tracked supply lines.</p>
      </div>
    `;

  return `
    <div
      data-zone-modal
      role="dialog"
      aria-modal="true"
      aria-label="Spatial audit for Zone ${esc(zone.zone)}"
      class="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div data-zone-modal-close class="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"></div>
      <div class="relative z-10 flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-black/10">
        <header class="flex items-start justify-between gap-4 px-6 py-5" style="background:${esc(zone.hex)};color:${esc(ink)}">
          <div>
            <p class="text-[10px] font-semibold uppercase tracking-widest opacity-80">Spatial Audit &middot; Zone Coordinate</p>
            <h2 class="mt-0.5 text-2xl font-black leading-none">Zone ${esc(zone.zone)} &mdash; ${esc(zone.description)}</h2>
            <p class="mt-2 text-xs font-semibold opacity-90">Designated color: ${esc(zone.color)}</p>
          </div>
          <button
            type="button"
            data-zone-modal-close
            aria-label="Close spatial audit"
            class="rounded-md bg-black/20 p-1.5 text-lg leading-none transition hover:bg-black/40 focus:outline-none focus:ring-2 focus:ring-white/70"
          >&times;</button>
        </header>

        <div class="grid grid-cols-3 gap-px border-b border-slate-200 bg-slate-200 text-center">
          <div class="bg-white px-4 py-3">
            <p class="text-xl font-black text-slate-900">${esc(items.length)}</p>
            <p class="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Audited Lines</p>
          </div>
          <div class="bg-white px-4 py-3">
            <p class="text-xl font-black text-slate-900">${esc(totalUnits)}</p>
            <p class="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Total Units</p>
          </div>
          <div class="bg-white px-4 py-3">
            <p class="text-xl font-black text-slate-900">$${esc(totalValue.toFixed(2))}</p>
            <p class="text-[10px] font-semibold uppercase tracking-wide text-slate-400">On-Hand Value</p>
          </div>
        </div>

        <div class="flex-1 overflow-y-auto">${body}</div>
      </div>
    </div>
  `;
}

// ---- Default export ---------------------------------------------------------

export default function LocationsView(state = {}) {
  const supplies = Array.isArray(state.supplies) ? state.supplies : [];
  const byZone = indexByZone(supplies);
  const selectedZone = state.selectedZone ?? null;

  const modal =
    selectedZone && ZONE_METRICS[selectedZone]
      ? renderAuditModal(selectedZone, byZone)
      : '';

  return `
    <div class="space-y-6">
      <header>
        <h1 class="text-2xl font-bold text-slate-900">Storage Locations</h1>
        <p class="mt-1 text-sm text-slate-500">
          Physical split-screen rack grid. Click any zone box to open its absolute spatial audit.
        </p>
      </header>

      <div class="relative grid grid-cols-1 gap-6 lg:grid-cols-2">
        ${renderRack('left', byZone)}
        <div class="pointer-events-none absolute inset-y-4 left-1/2 hidden w-px -translate-x-1/2 bg-slate-300 lg:block" aria-hidden="true"></div>
        ${renderRack('right', byZone)}
      </div>

      ${renderBinReference()}

      ${modal}
    </div>
  `;
}