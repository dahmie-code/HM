MetricCard.js:
const ACCENTS = {
  sky: { bar: 'bg-sky-500', value: 'text-sky-700', chip: 'bg-sky-50 text-sky-700' },
  amber: { bar: 'bg-amber-500', value: 'text-amber-700', chip: 'bg-amber-50 text-amber-700' },
  rose: { bar: 'bg-rose-500', value: 'text-rose-700', chip: 'bg-rose-50 text-rose-700' },
  emerald: { bar: 'bg-emerald-500', value: 'text-emerald-700', chip: 'bg-emerald-50 text-emerald-700' },
};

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

// Render one KPI summary card to an HTML string.
//   options.label  : string - metric name
//   options.value  : string|number - headline figure
//   options.hint   : string - small supporting caption
//   options.icon   : string - optional leading glyph/HTML entity
//   options.accent : 'sky' | 'amber' | 'rose' | 'emerald'
export function MetricCard({
  label = '',
  value = '',
  hint = '',
  icon = '',
  accent = 'sky',
} = {}) {
  const a = ACCENTS[accent] || ACCENTS.sky;

  return `
    <div class="relative overflow-hidden rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
      <span class="absolute inset-y-0 left-0 w-1 ${a.bar}"></span>
      <div class="flex items-start justify-between gap-3">
        <p class="text-xs font-semibold uppercase tracking-wide text-slate-500">${esc(label)}</p>
        ${icon ? `<span class="flex h-7 w-7 items-center justify-center rounded-md text-sm font-bold ${a.chip}">${icon}</span>` : ''}
      </div>
      <p class="mt-2 text-3xl font-black leading-none ${a.value}">${esc(value)}</p>
      ${hint ? `<p class="mt-1.5 text-xs font-medium text-slate-400">${esc(hint)}</p>` : ''}
    </div>
  `;
}

// ---- Derived KPI strip ------------------------------------------------------

// Compute the headline KPIs from the live supplies array.
//   - totalUnits  : sum of on-hand quantities across all items
//   - lowStock    : count of items at/below their reorder level
//   - expiring    : count of expiry-tracked items expiring within `windowDays`
export function computeMetrics(supplies = [], windowDays = 180) {
  const now = Date.now();
  const horizon = now + windowDays * 24 * 60 * 60 * 1000;

  let totalUnits = 0;
  let lowStock = 0;
  let expiring = 0;

  for (const item of supplies) {
    totalUnits += Number(item.quantity) || 0;
    if (item.quantity <= item.reorderLevel) lowStock += 1;
    if (item.expiryTrack && item.expiryDate) {
      const t = new Date(item.expiryDate).getTime();
      if (!Number.isNaN(t) && t <= horizon) expiring += 1;
    }
  }

  return { totalUnits, lowStock, expiring, windowDays };
}

// Render the full responsive KPI strip from the supplies array.
export function MetricStrip(supplies = []) {
  const m = computeMetrics(supplies);

  const cards = [
    MetricCard({
      label: 'Total Systemic Units',
      value: m.totalUnits.toLocaleString(),
      hint: `${supplies.length} tracked line items`,
      icon: '&#931;', // sigma
      accent: 'sky',
    }),
    MetricCard({
      label: 'Active Low Stock',
      value: m.lowStock,
      hint: 'at or below reorder level',
      icon: '&#9888;', // warning triangle
      accent: 'amber',
    }),
    MetricCard({
      label: 'Expiring Line Items',
      value: m.expiring,
      hint: `within ${m.windowDays} days`,
      icon: '&#9203;', // hourglass
      accent: 'rose',
    }),
  ].join('');

  return `
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      ${cards}
    </div>
  `;
}

export default MetricCard;
