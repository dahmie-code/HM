DashboardView.js:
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

// Per-action visual treatment for the activity timeline.
const ACTION_STYLES = {
  INTAKE: { dot: 'bg-emerald-500', chip: 'bg-emerald-50 text-emerald-700 ring-emerald-200', glyph: '&#8593;' },
  DISPENSE: { dot: 'bg-sky-500', chip: 'bg-sky-50 text-sky-700 ring-sky-200', glyph: '&#8595;' },
  ADJUST: { dot: 'bg-amber-500', chip: 'bg-amber-50 text-amber-700 ring-amber-200', glyph: '&#8644;' },
  EXPIRE_CHECK: { dot: 'bg-rose-500', chip: 'bg-rose-50 text-rose-700 ring-rose-200', glyph: '&#9203;' },
};

const KPI_ACCENTS = {
  sky: { bar: 'bg-sky-500', value: 'text-sky-700', chip: 'bg-sky-50 text-sky-700' },
  amber: { bar: 'bg-amber-500', value: 'text-amber-700', chip: 'bg-amber-50 text-amber-700' },
  rose: { bar: 'bg-rose-500', value: 'text-rose-700', chip: 'bg-rose-50 text-rose-700' },
  emerald: { bar: 'bg-emerald-500', value: 'text-emerald-700', chip: 'bg-emerald-50 text-emerald-700' },
};

// Render a single KPI metric card.
function kpiCard({ label, value, hint, icon, accent = 'sky' }) {
  const a = KPI_ACCENTS[accent] || KPI_ACCENTS.sky;
  return `
    <div class="relative overflow-hidden rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200 transition hover:shadow-md">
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

// Compact relative-time formatter for the activity feed timestamps.
function formatWhen(iso) {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '';
  const diff = Date.now() - t;
  const abs = Math.abs(diff);
  const min = 60 * 1000;
  const hour = 60 * min;
  const day = 24 * hour;
  let rel;
  if (abs < hour) rel = `${Math.max(1, Math.round(abs / min))}m ago`;
  else if (abs < day) rel = `${Math.round(abs / hour)}h ago`;
  else rel = `${Math.round(abs / day)}d ago`;
  const date = new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return `${date} \u00b7 ${rel}`;
}

// ---- Schema-tolerant field readers ------------------------------------------
// The inventory model has evolved across imports, so equivalent fields may
// appear under different names. These readers resolve a canonical value from
// whichever alias is present on a record.

// Pick the first defined value from a list of candidate object keys.
function pick(obj, keys) {
  for (const key of keys) {
    const v = obj[key];
    if (v !== undefined && v !== null) return v;
  }
  return undefined;
}

// On-hand unit count, tolerant of `quantity` or `qty`.
function readQuantity(item) {
  return Number(pick(item, ['quantity', 'qty'])) || 0;
}

// Reorder threshold, tolerant of `reorderLevel`, `reorder_level`, or `reorder`.
// Returns undefined when no threshold is defined so callers can skip the check.
function readReorderLevel(item) {
  const v = pick(item, ['reorderLevel', 'reorder_level', 'reorder']);
  if (v === undefined) return undefined;
  const n = Number(v);
  return Number.isNaN(n) ? undefined : n;
}

// A valid, present expiration date, tolerant of `expiryDate`, `expiration_date`,
// or `expiry`. Empty strings, null, undefined and "N/A" are treated as absent.
function readExpiryDate(item) {
  const v = pick(item, ['expiryDate', 'expiration_date', 'expiry']);
  if (v === undefined) return undefined;
  const s = String(v).trim();
  if (s === '' || s.toUpperCase() === 'N/A') return undefined;
  return s;
}

// ---- KPI computation --------------------------------------------------------

function computeKpis(supplies, logs) {
  let totalUnits = 0;
  let lowStock = 0;
  let expiryLines = 0;
  let fifoLines = 0;

  for (const item of supplies) {
    const quantity = readQuantity(item);
    totalUnits += quantity;

    const reorder = readReorderLevel(item);
    if (reorder !== undefined && quantity <= reorder) lowStock += 1;

    if (readExpiryDate(item) !== undefined) expiryLines += 1;

    if (item.fifo) fifoLines += 1;
  }

  // --- Aggregate Dispatched Logs to Find Most-Used Item ---
  const usageMap = {};
  for (const log of logs) {
    if (readAction(log) === 'DISPENSE') {
      const ref = readSupplyRef(log);
      const delta = Math.abs(readDelta(log));
      if (ref) {
        usageMap[ref] = (usageMap[ref] || 0) + delta;
      }
    }
  }

  // Build name resolution map using existing indexing logic
  const nameById = new Map();
  for (const s of supplies) {
    const name = s.name || s.id;
    if (s.id !== undefined && s.id !== null) nameById.set(String(s.id), name);
    const code = pick(s, ['code', 'item_code']);
    if (code !== undefined && code !== null) nameById.set(String(code), name);
  }

  let mostUsedName = 'None';
  let maxUsage = 0;
  for (const [ref, total] of Object.entries(usageMap)) {
    if (total > maxUsage) {
      maxUsage = total;
      mostUsedName = nameById.get(ref) || ref;
    }
  }

  const mostUsedLabel = maxUsage > 0 ? `${mostUsedName} (${maxUsage} units)` : 'No recent dispatches';

  return {
    totalUnits,
    lowStock,
    expiryLines,
    fifoLines,
    totalLogs: logs.length,
    mostUsedLabel
  };
}

// ---- Section renderers ------------------------------------------------------

function renderKpiGrid(kpis, supplyCount) {
  const cards = [
    kpiCard({
      label: 'Total Inventory Units',
      value: kpis.totalUnits.toLocaleString(),
      hint: `${supplyCount} tracked line items`,
      icon: '&#931;', // sigma
      accent: 'sky',
    }),
    kpiCard({
      label: 'Active Low Stock Alerts',
      value: kpis.lowStock,
      hint: 'at or below reorder level',
      icon: '&#9888;', // warning triangle
      accent: 'amber',
    }),
    kpiCard({
      label: 'Monitored Expiry Lines',
      value: kpis.expiryLines,
      hint: 'lots with active expiry tracking',
      icon: '&#9203;', // hourglass
      accent: 'rose',
    }),
    kpiCard({
      label: 'Most-Used Clinic Asset',
      value: kpis.mostUsedLabel,
      hint: 'by cumulative dispense volume',
      icon: '🔥', // fire glyph
      accent: 'emerald',
    }),
  ].join('');

  return `
    <section aria-label="Key performance indicators">
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        ${cards}
      </div>
    </section>
  `;
}

function renderBaselines(kpis = {}) {
  const tiles = [
    {
      label: 'Budget Allocation',
      value: '$191.99',
      hint: 'Industrial bin & tracking spend',
      accent: 'sky',
      glyph: '&#36;',
    },
    {
      label: 'FIFO Lines',
      value: Number(kpis.fifoLines) || 0,
      hint: 'First-In-First-Out rotation nodes',
      accent: 'emerald',
      glyph: '&#8635;',
    },
    {
      label: 'Expiry Tracking Nodes',
      value: Number(kpis.expiryLines) || 0,
      hint: 'Monitored expiration checkpoints',
      accent: 'rose',
      glyph: '&#9201;',
    },
  ];

  const cards = tiles.map((t) => {
    const a = KPI_ACCENTS[t.accent] || KPI_ACCENTS.sky;
    return `
      <div class="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <span class="flex h-12 w-12 flex-none items-center justify-center rounded-lg text-xl font-bold ${a.chip}">${t.glyph}</span>
        <div class="min-w-0">
          <p class="text-2xl font-black leading-none ${a.value}">${esc(t.value)}</p>
          <p class="mt-1 text-sm font-semibold text-slate-700">${esc(t.label)}</p>
          <p class="mt-0.5 text-xs text-slate-400">${esc(t.hint)}</p>
        </div>
      </div>
    `;
  }).join('');

  return `
    <section aria-label="Industrial baselines">
      <div class="mb-3 flex items-center justify-between">
        <h2 class="text-lg font-bold text-slate-800">Industrial Baselines</h2>
        <span class="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Catalog Reference</span>
      </div>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
        ${cards}
      </div>
    </section>
  `;
}

// Resolve a canonical action key from a log entry, case-insensitively, so
// variants like `expire_check`, `Expire_Check` and `EXPIRE_CHECK` all match.
function readAction(log) {
  const raw = pick(log, ['action', 'type', 'event']);
  return String(raw ?? '').trim().toUpperCase();
}

// Resolve the supply reference from any of the known alias fields.
function readSupplyRef(log) {
  const v = pick(log, ['supplyId', 'itemId', 'item_code', 'item_name']);
  return v === undefined ? '' : String(v);
}

// Quantity change on a log entry, tolerant of `delta` or `qty`.
function readDelta(log) {
  return Number(pick(log, ['delta', 'qty'])) || 0;
}

// Actor responsible for the entry, tolerant of `user` or `team`.
function readActor(log) {
  const v = pick(log, ['user', 'team']);
  return v === undefined ? '' : String(v);
}

// Human-readable note, falling back to a sensible default per action.
function readNote(log, actionKey, supplyName) {
  const v = pick(log, ['note', 'notes', 'message']);
  if (v !== undefined && String(v).trim() !== '') return String(v);
  const label = String(actionKey || 'ACTIVITY').replace(/_/g, ' ').toLowerCase();
  return supplyName ? `${label} - ${supplyName}` : label;
}

function renderTimeline(logs, supplies) {
  // Index supplies by both id and code for resilient name resolution.
  const nameById = new Map();
  for (const s of supplies) {
    const name = s.name || s.id;
    if (s.id !== undefined && s.id !== null) nameById.set(String(s.id), name);
    const code = pick(s, ['code', 'item_code']);
    if (code !== undefined && code !== null) nameById.set(String(code), name);
  }

  // Newest first.
  const ordered = [...logs].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
  );

  const items = ordered.length
    ? ordered.map((log) => {
        const actionKey = readAction(log);
        const style = ACTION_STYLES[actionKey] || ACTION_STYLES.ADJUST;
        const ref = readSupplyRef(log);
        const supplyName = nameById.get(ref) || ref;
        const actor = readActor(log);
        const note = readNote(log, actionKey, supplyName);
        const delta = readDelta(log);
        const deltaLabel = delta > 0 ? `+${delta}` : `${delta}`;
        const showDelta = delta !== 0;
        return `
          <li class="relative flex gap-4 pb-6 last:pb-0">
            <span class="absolute left-[7px] top-4 h-full w-px bg-slate-200 group-last:hidden"></span>
            <span class="relative z-10 mt-1.5 h-4 w-4 flex-none rounded-full ${style.dot} ring-4 ring-white"></span>
            <div class="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white p-3 shadow-sm transition hover:border-slate-300 hover:shadow">
              <div class="flex flex-wrap items-center gap-2">
                <span class="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-bold uppercase tracking-wide ring-1 ${style.chip}">
                  <span aria-hidden="true">${style.glyph}</span>${esc(actionKey)}
                </span>
                <span class="truncate text-sm font-semibold text-slate-800">${esc(supplyName)}</span>
                ${showDelta ? `<span class="ml-auto text-sm font-black ${delta > 0 ? 'text-emerald-600' : 'text-sky-600'}">${esc(deltaLabel)}</span>` : ''}
              </div>
              <p class="mt-1 text-sm text-slate-600">${esc(note)}</p>
              <div class="mt-1.5 flex items-center gap-2 text-xs text-slate-400">
                <span class="font-medium text-slate-500">${esc(actor)}</span>
                <span aria-hidden="true">&middot;</span>
                <time datetime="${esc(log.timestamp)}">${esc(formatWhen(log.timestamp))}</time>
              </div>
            </div>
          </li>
        `;
      }).join('')
    : `<li class="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-400">No transaction activity recorded yet.</li>`;

  return `
    <section aria-label="Recent activity" class="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div class="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <h2 class="text-lg font-bold text-slate-800">Recent Activity</h2>
        <span class="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-500">${esc(ordered.length)} entries</span>
      </div>
      <div class="max-h-[28rem] overflow-y-auto px-5 py-4">
        <ul class="group">
          ${items}
        </ul>
      </div>
    </section>
  `;
}

// ---- Default export ---------------------------------------------------------

export default function DashboardView(state = {}) {
  const supplies = Array.isArray(state.supplies) ? state.supplies : [];
  const logs = Array.isArray(state.logs) ? state.logs : [];
  const kpis = computeKpis(supplies, logs);

  return `
    <div class="space-y-8">
      <header>
        <h1 class="text-2xl font-bold text-slate-900">Operations Dashboard</h1>
        <p class="mt-1 text-sm text-slate-500">Live snapshot of clinic inventory, baselines, and activity.</p>
      </header>

      ${renderKpiGrid(kpis, supplies.length)}

      ${renderBaselines(kpis)}

      ${renderTimeline(logs, supplies)}
    </div>
  `;
}