UsageView.js:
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

// ---- Constants --------------------------------------------------------------

// The three dispensing teams that draw down clinic stock.
const TEAMS = [
  { key: 'np', label: 'NP Team' },
  { key: 'walkin', label: 'Walk-in Clinic Team' },
  { key: 'shelter', label: 'Health Shelter Team' },
];

// Default form values; merged over by any in-flight state.usage values.
const DEFAULTS = {
  team: '',
  product: '',
  quantity: '',
  reason: '',
  code: '',
  description: '',
  supplier: '',
  intakeQuantity: '',
  threshold: '',
  zone: '',
  bin: '',
};

// Shared field-control classes for consistent input styling across both cards.
const CONTROL =
  'w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200';

// ---- Small field renderers --------------------------------------------------

// A labelled wrapper around any control markup.
function fieldShell(label, controlHtml, { hint } = {}) {
  return `
    <div class="space-y-1.5">
      <label class="block text-xs font-semibold uppercase tracking-wide text-slate-500">${esc(label)}</label>
      ${controlHtml}
      ${hint ? `<p class="text-xs font-medium text-slate-400">${esc(hint)}</p>` : ''}
    </div>
  `;
}

// Build <option> markup from {value,label} pairs with a leading placeholder.
function options(list, selected, placeholder) {
  const head = `<option value="" ${selected ? '' : 'selected'} disabled>${esc(placeholder)}</option>`;
  const body = list
    .map((opt) => {
      const isSel = String(opt.value) === String(selected);
      return `<option value="${esc(opt.value)}" ${isSel ? 'selected' : ''}>${esc(opt.label)}</option>`;
    })
    .join('');
  return head + body;
}

// ---- Form A: Outbound Dispatch ----------------------------------------------

function renderDispatchCard(supplies, usage) {
  const teamOptions = options(
    TEAMS.map((t) => ({ value: t.key, label: t.label })),
    usage.team,
    'Select dispensing team\u2026',
  );

  // Product autocomplete picker: a <select> backed by a <datalist>-style loop
  // over the live supply records, surfacing name + catalog code + on-hand qty.
  const productOptions = supplies.length
    ? options(
        supplies.map((item) => ({
          value: item.id,
          label: `${item.name} (${item.id}) \u2014 ${Number(item.quantity) || 0} on hand`,
        })),
        usage.product,
        'Search the catalog\u2026',
      )
    : `<option value="" selected disabled>No supply lines available yet</option>`;

  return `
    <section
      aria-label="Outbound dispatch"
      class="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
    >
      <header class="flex items-start justify-between gap-3 border-b border-slate-100 bg-slate-50 px-5 py-4">
        <div>
          <div class="flex items-center gap-2">
            <span class="flex h-7 w-7 items-center justify-center rounded-md bg-sky-50 text-sm font-bold text-sky-700" aria-hidden="true">&#8595;</span>
            <h2 class="text-base font-bold text-slate-800">Outbound Dispatch</h2>
          </div>
          <p class="mt-1 text-xs font-medium text-slate-500">Withdraw on-hand stock for a clinic team.</p>
        </div>
        <span class="rounded-full bg-sky-50 px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-sky-700">Form A</span>
      </header>

      <form data-usage-form="dispatch" class="flex flex-1 flex-col gap-4 px-5 py-5">
        ${fieldShell(
          'Dispensing Team',
          `<select data-dispatch-team aria-label="Dispensing team" class="${CONTROL}">${teamOptions}</select>`,
        )}

        ${fieldShell(
          'Product Picker',
          `
            <input
              type="text"
              list="dispatch-product-list"
              data-dispatch-product-search
              value="${esc(usage.product)}"
              placeholder="Type to autocomplete by name or code\u2026"
              aria-label="Product autocomplete search"
              class="${CONTROL}"
            />
            <datalist id="dispatch-product-list">
              ${supplies
                .map(
                  (item) =>
                    `<option value="${esc(item.id)}">${esc(item.name)} \u2014 ${esc(Number(item.quantity) || 0)} on hand</option>`,
                )
                .join('')}
            </datalist>
            <select data-dispatch-product aria-label="Product selection" class="${CONTROL} mt-2">${productOptions}</select>
          `,
          { hint: 'Start typing to autocomplete, or pick from the catalog list.' },
        )}

        ${fieldShell(
          'Quantity',
          `
            <input
              type="number"
              min="1"
              step="1"
              data-dispatch-quantity
              value="${esc(usage.quantity)}"
              placeholder="0"
              aria-label="Quantity to dispatch"
              class="${CONTROL}"
            />
          `,
        )}

        ${fieldShell(
          'Scenario Reason',
          `
            <input
              type="text"
              data-dispatch-reason
              value="${esc(usage.reason)}"
              placeholder="e.g. Wound care station restock"
              aria-label="Scenario reason"
              class="${CONTROL}"
            />
          `,
        )}

        <div class="mt-auto pt-2">
          <button
            type="submit"
            class="w-full rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-300"
          >Dispatch Stock</button>
        </div>
      </form>
    </section>
  `;
}

// ---- Form B: Inbound Intake Wizard ------------------------------------------

function renderIntakeCard(usage) {
  const zoneList = Object.values(ZONE_METRICS).map((z) => ({
    value: z.zone,
    label: `Zone ${z.zone} \u2014 ${z.description}`,
  }));

  const binList = Object.entries(ULINE_BINS).map(([key, bin]) => ({
    value: key,
    label: `${bin.label} \u2014 ${bin.dims} (${bin.sku})`,
  }));

  const zoneOptions = options(zoneList, usage.zone, 'Pair to a storage zone\u2026');
  const binOptions = options(binList, usage.bin, 'Pick a Uline bin model\u2026');

  return `
    <section
      aria-label="Inbound intake wizard"
      class="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
    >
      <header class="flex items-start justify-between gap-3 border-b border-slate-100 bg-slate-50 px-5 py-4">
        <div>
          <div class="flex items-center gap-2">
            <span class="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-50 text-sm font-bold text-emerald-700" aria-hidden="true">&#43;</span>
            <h2 class="text-base font-bold text-slate-800">Inbound Intake &amp; Replenish Control Panel</h2>
          </div>
          <p class="mt-1 text-xs font-medium text-slate-500">
            Receive incoming supply deliveries. Enter an existing Item Code to
            replenish stock levels instantly, or complete all fields to onboard
            a brand-new supply line asset.
          </p>
        </div>
        <span class="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-emerald-700">Form B</span>
      </header>

      <form data-usage-form="intake" class="flex flex-1 flex-col gap-4 px-5 py-5">
        <div class="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <span class="font-bold">Pro Tip:</span> To restock an item already in
          the inventory ledger, simply enter its Item Code and Delivery Quantity.
          Existing inventory will be replenished automatically. Complete the
          remaining fields only when onboarding a brand-new supply line asset.
        </div>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          ${fieldShell(
            'Custom Item Code',
            `
              <input
                type="text"
                data-intake-code
                value="${esc(usage.code)}"
                placeholder="e.g. HS-COT-01"
                aria-label="Custom item code"
                class="${CONTROL} font-mono"
              />
            `,
          )}

          ${fieldShell(
            'Contract Supplier',
            `
              <input
                type="text"
                data-intake-supplier
                value="${esc(usage.supplier)}"
                placeholder="e.g. Medline"
                aria-label="Contract supplier"
                class="${CONTROL}"
              />
            `,
          )}
        </div>

        ${fieldShell(
          'Description',
          `
            <input
              type="text"
              data-intake-description
              value="${esc(usage.description)}"
              placeholder="Human-readable item label"
              aria-label="Item description"
              class="${CONTROL}"
            />
          `,
        )}

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          ${fieldShell(
            'Delivery Quantity',
            `
              <input
                type="number"
                min="0"
                step="1"
                data-intake-quantity
                value="${esc(usage.intakeQuantity)}"
                placeholder="0"
                aria-label="Initial quantity"
                class="${CONTROL}"
              />
            `,
          )}

          ${fieldShell(
            'Minimum Safety Threshold',
            `
              <input
                type="number"
                min="0"
                step="1"
                data-intake-threshold
                value="${esc(usage.threshold)}"
                placeholder="0"
                aria-label="Minimum safety threshold"
                class="${CONTROL}"
              />
            `,
            { hint: 'Reorder is triggered at or below this level.' },
          )}
        </div>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          ${fieldShell(
            'Storage Room Zone',
            `<select data-intake-zone aria-label="Storage zone" class="${CONTROL}">${zoneOptions}</select>`,
          )}

          ${fieldShell(
            'Uline Bin Model',
            `<select data-intake-bin aria-label="Uline bin model" class="${CONTROL}">${binOptions}</select>`,
          )}
        </div>

        <div class="mt-auto pt-2">
          <button
            type="submit"
            class="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-300"
          >Receive Stock / Register Supply</button>
        </div>
      </form>
    </section>
  `;
}

// ---- Default export ---------------------------------------------------------

export default function UsageView(state = {}) {
  const supplies = Array.isArray(state.supplies) ? state.supplies : [];
  const usage = { ...DEFAULTS, ...(state.usage && typeof state.usage === 'object' ? state.usage : {}) };

  return `
    <div class="space-y-6">
      <header>
        <h1 class="text-2xl font-bold text-slate-900">Supply Usage</h1>
        <p class="mt-1 text-sm text-slate-500">
          Dispatch existing stock to clinic teams, or onboard entirely new supply lines.
        </p>
      </header>

      <div class="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
        ${renderDispatchCard(supplies, usage)}
        ${renderIntakeCard(usage)}
      </div>
    </div>
  `;
}