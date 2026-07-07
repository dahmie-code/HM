App.js:
import { initialSupplies, initialLogs } from './data/SuppliesData.js';

import DashboardView from './views/DashboardView.js';
import InventoryView from './views/InventoryView.js';
import UsageView from './views/UsageView.js';
import LocationsView from './views/LocationsView.js';
import ReportsView from './views/ReportsView.js';

import { ULINE_BINS, ZONE_METRICS } from './data/LocationData.js';
import { Navbar, NAV_TABS } from './components/Navbar.js';
import { showToast } from './components/Toast.js';
import { exportCSV } from './utils/exportCSV.js';
import { loadSupplies, loadLogs, saveSupplies, saveLogs } from './utils/storage.js';

const VIEW_BY_KEY = {
  dashboard: DashboardView,
  inventory: InventoryView,
  usage: UsageView,
  locations: LocationsView,
  reports: ReportsView,
};

const TABS = NAV_TABS.map((tab) => ({ ...tab, view: VIEW_BY_KEY[tab.key] }));

const TAB_KEYS = TABS.map((t) => t.key);

const App_State = {
  supplies: loadSupplies(initialSupplies),
  logs: loadLogs(initialLogs),
  activeTab: 'dashboard',
  selectedInventoryItem: null,
  search: '',
  category: 'all',
  usage: {},
  selectedZone: null,
};

// Persist the durable slices of state after any mutation.
function persist() {
  saveSupplies(App_State.supplies);
  saveLogs(App_State.logs);
}

// Generate a fresh, unique transaction log id.
function nextLogId() {
  const max = App_State.logs.reduce((m, log) => {
    const n = parseInt(String(log.id).replace(/\D/g, ''), 10);
    return Number.isNaN(n) ? m : Math.max(m, n);
  }, 0);
  return `LOG-${String(max + 1).padStart(4, '0')}`;
}

function Render_App() {
  const root = document.getElementById('app');
  if (!root) return;

  const tab = TABS.find((t) => t.key === App_State.activeTab) || TABS[0];

  // Views read `selectedId` (InventoryView); keep it in sync with the
  // canonical `selectedInventoryItem` slice before handing state down.
  const viewState = { ...App_State, selectedId: App_State.selectedInventoryItem };

  root.innerHTML = `
    <div class="min-h-screen bg-slate-50">
      ${Navbar(App_State.activeTab)}
      <main class="mx-auto max-w-6xl px-4 py-8">
        ${tab.view(viewState)}
      </main>
    </div>
  `;
}

// Apply a state mutation and immediately repaint.
function setState(patch) {
  Object.assign(App_State, patch);
  persist();
  Render_App();
}

// Navigation tab switching + row clicks + inspector/modal close affordances.
function handleClick(event) {
  const target = event.target;

  // --- Navigation tab switching -------------------------------------------
  const navBtn = target.closest('[data-nav-tab]');
  if (navBtn) {
    const key = navBtn.getAttribute('data-nav-tab');
    if (TAB_KEYS.includes(key) && key !== App_State.activeTab) {
      setState({ activeTab: key });
    }
    return;
  }

  // --- Inventory category filter tabs -------------------------------------
  const catBtn = target.closest('[data-inventory-category]');
  if (catBtn) {
    setState({ category: catBtn.getAttribute('data-inventory-category') });
    return;
  }

  // --- Inspector close ----------------------------------------------------
  if (target.closest('[data-inspector-close]')) {
    setState({ selectedInventoryItem: null });
    return;
  }

  // --- Locations zone modal: close (backdrop or button) -------------------
  if (target.closest('[data-zone-modal-close]')) {
    setState({ selectedZone: null });
    return;
  }

  // --- Locations zone box: open spatial audit modal -----------------------
  const zoneBox = target.closest('[data-location-zone]');
  if (zoneBox) {
    setState({ selectedZone: zoneBox.getAttribute('data-location-zone') });
    return;
  }

  // --- Inventory row click: open the sidebar inspector --------------------
  const row = target.closest('[data-inventory-row]');
  if (row) {
    const id = row.getAttribute('data-inventory-row');
    // Toggle off if the same row is clicked again.
    setState({
      selectedInventoryItem: id === App_State.selectedInventoryItem ? null : id,
    });
    return;
  }

  // --- Reports CSV export --------------------------------------------------
  if (target.closest('[data-report-export="csv"]')) {
    exportInventoryCSV();
    return;
  }
}

// Keyboard activation for selectable inventory rows (Enter / Space).
function handleKeydown(event) {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  const row = event.target.closest('[data-inventory-row]');
  if (!row) return;
  event.preventDefault();
  const id = row.getAttribute('data-inventory-row');
  setState({
    selectedInventoryItem: id === App_State.selectedInventoryItem ? null : id,
  });
}

function handleInput(event) {
  const target = event.target;

  if (target.matches('[data-inventory-search]')) {
    App_State.search = target.value;
    // Live-filter the table without losing focus: re-render then restore the
    // caret into the freshly-rendered search field.
    const caret = target.selectionStart;
    Render_App();
    const next = document.querySelector('[data-inventory-search]');
    if (next) {
      next.focus();
      try { next.setSelectionRange(caret, caret); } catch (_) { /* noop */ }
    }
    return;
  }

  // Usage form fields -> stash into App_State.usage without re-rendering.
  const usageField = USAGE_FIELD_MAP[firstMatchingKey(target)];
  if (usageField) {
    App_State.usage = { ...App_State.usage, [usageField]: target.value };
  }
}

// Map each usage form control selector to its App_State.usage key.
const USAGE_FIELD_MAP = {
  'data-dispatch-team': 'team',
  'data-dispatch-product-search': 'product',
  'data-dispatch-product': 'product',
  'data-dispatch-quantity': 'quantity',
  'data-dispatch-reason': 'reason',
  'data-intake-code': 'code',
  'data-intake-description': 'description',
  'data-intake-supplier': 'supplier',
  'data-intake-quantity': 'intakeQuantity',
  'data-intake-threshold': 'threshold',
  'data-intake-zone': 'zone',
  'data-intake-bin': 'bin',
};

// Return the first usage-data attribute present on an element, or undefined.
function firstMatchingKey(el) {
  return Object.keys(USAGE_FIELD_MAP).find((attr) => el.hasAttribute(attr));
}

// Form submissions on the usage (dispatch / intake) workspace.
function handleSubmit(event) {
  const form = event.target.closest('[data-usage-form]');
  if (!form) return;
  event.preventDefault();

  const kind = form.getAttribute('data-usage-form');
  if (kind === 'dispatch') {
    submitDispatch(form);
  } else if (kind === 'intake') {
    submitIntake(form);
  }
}

// ---------------------------------------------------------------------------
// State mutations driven by form submissions
// ---------------------------------------------------------------------------

// Form A: withdraw on-hand stock for a clinic team (DISPENSE log entry).
function submitDispatch(form) {
  const team = form.querySelector('[data-dispatch-team]')?.value || '';
  const productId =
    form.querySelector('[data-dispatch-product]')?.value ||
    form.querySelector('[data-dispatch-product-search]')?.value ||
    '';
  const quantity = parseInt(
    form.querySelector('[data-dispatch-quantity]')?.value || '0',
    10,
  );
  const reason = form.querySelector('[data-dispatch-reason]')?.value || '';

  const item = App_State.supplies.find((s) => s.id === productId);

  if (!item) {
    showToast({ message: 'Select a valid product to dispatch.', variant: 'error' });
    return;
  }
  if (!Number.isFinite(quantity) || quantity <= 0) {
    showToast({ message: 'Enter a quantity greater than zero.', variant: 'error' });
    return;
  }
  if (quantity > item.quantity) {
    showToast({
      message: `Only ${item.quantity} unit(s) of ${item.name} on hand.`,
      variant: 'warning',
    });
    return;
  }

  // Mutate stock + append an audit log entry (immutable updates).
  const supplies = App_State.supplies.map((s) =>
    s.id === item.id ? { ...s, quantity: s.quantity - quantity } : s,
  );
  const log = {
    id: nextLogId(),
    supplyId: item.id,
    action: 'DISPENSE',
    delta: -quantity,
    user: team || 'clinic.team',
    note: reason || `Dispatched to ${team || 'clinic team'}`,
    timestamp: new Date().toISOString(),
  };

  setState({ supplies, logs: [...App_State.logs, log], usage: {} });
  showToast({
    message: `Dispatched ${quantity} \u00d7 ${item.name}.`,
    title: 'Stock Dispatched',
    variant: 'success',
  });
}

function submitIntake(form) {
  const code = (form.querySelector('[data-intake-code]')?.value || '').trim();
  const description = (form.querySelector('[data-intake-description]')?.value || '').trim();
  const supplier = (form.querySelector('[data-intake-supplier]')?.value || '').trim();
  const quantity = parseInt(form.querySelector('[data-intake-quantity]')?.value || '0', 10);
  const threshold = parseInt(form.querySelector('[data-intake-threshold]')?.value || '0', 10);
  const zone = form.querySelector('[data-intake-zone]')?.value || '';
  const bin = form.querySelector('[data-intake-bin]')?.value || '';

  if (!code) {
    showToast({ message: 'Item code is required.', variant: 'error' });
    return;
  }

  // Look for an existing product match
  const existingItem = App_State.supplies.find((s) => s.id === code);

  if (existingItem) {
    // --- MODE A: REPLENISH EXISTING STOCK LEVELS ---
    const amtToAdd = Number.isFinite(quantity) ? quantity : 0;
    if (amtToAdd <= 0) {
      showToast({ message: 'Enter a quantity greater than zero to replenish stock.', variant: 'error' });
      return;
    }

    const supplies = App_State.supplies.map((s) =>
      s.id === code ? { ...s, quantity: s.quantity + amtToAdd } : s
    );

    const log = {
      id: nextLogId(),
      supplyId: code,
      action: 'INTAKE',
      delta: amtToAdd,
      user: 'intake.wizard',
      note: `Restocked +${amtToAdd} units from ${supplier || "Unknown Supplier"}`,
      timestamp: new Date().toISOString(),
    };

    setState({ supplies, logs: [...App_State.logs, log], usage: {} });
    showToast({
      message: `Restocked ${amtToAdd} \u00d7 ${existingItem.name}.`,
      title: 'Inventory Replenished',
      variant: 'success',
    });
    return;
  }

  // --- MODE B: ONBOARD BRAND-NEW SUPPLY LINE ASSET ---
  if (!description) {
    showToast({ message: 'Item description is required for new assets.', variant: 'error' });
    return;
  }
  if (!ZONE_METRICS[zone]) {
    showToast({ message: 'Select a valid storage zone.', variant: 'error' });
    return;
  }
  if (!ULINE_BINS[bin]) {
    showToast({ message: 'Select a valid Uline bin model.', variant: 'error' });
    return;
  }

  const newItem = {
    id: code,
    name: description,
    pool: 'Health Shelter Clinic',
    zone,
    binSize: bin,
    quantity: Number.isFinite(quantity) ? quantity : 0,
    reorderLevel: Number.isFinite(threshold) ? threshold : 0,
    monthlyUse: 0,
    unitCost: 0,
    supplier: supplier || 'Unassigned',
    fifo: false,
    expiryTrack: false,
    infrequent: false,
    expiryDate: null,
  };

  const log = {
    id: nextLogId(),
    supplyId: newItem.id,
    action: 'INTAKE',
    delta: newItem.quantity,
    user: 'intake.wizard',
    note: `New supply line onboarded - ${newItem.name}`,
    timestamp: new Date().toISOString(),
  };

  setState({
    supplies: [...App_State.supplies, newItem],
    logs: [...App_State.logs, log],
    usage: {},
  });
  showToast({
    message: `Registered ${newItem.name} (${newItem.id}).`,
    title: 'New Supply Onboarded',
    variant: 'success',
  });
}

function exportInventoryCSV() {
  const rows = App_State.supplies.map((item) => {
    const zone = ZONE_METRICS[item.zone];
    const bin = ULINE_BINS[item.binSize];
    return {
      id: item.id,
      name: item.name,
      pool: item.pool,
      zone: item.zone,
      zoneDescription: zone ? zone.description : '',
      binModel: bin ? bin.label : '',
      binSku: bin ? bin.sku : '',
      quantity: item.quantity,
      reorderLevel: item.reorderLevel,
      monthlyUse: item.monthlyUse,
      unitCost: item.unitCost,
      lineValue: (Number(item.quantity) || 0) * (Number(item.unitCost) || 0),
      supplier: item.supplier,
      expiryDate: item.expiryDate || '',
    };
  });

  if (rows.length === 0) {
    showToast({ message: 'No inventory rows to export.', variant: 'warning' });
    return;
  }

  exportCSV(rows, 'hope-clinic-report.csv');
  showToast({
    message: `Exported ${rows.length} inventory rows.`,
    title: 'CSV Downloaded',
    variant: 'success',
  });
}

// ---------------------------------------------------------------------------
// Wire the global delegated listeners on the window object.
// ---------------------------------------------------------------------------
window.addEventListener('click', handleClick);
window.addEventListener('keydown', handleKeydown);
window.addEventListener('input', handleInput);
window.addEventListener('submit', handleSubmit);

// ---------------------------------------------------------------------------
// Bootstrap the execution loop on initial script load.
// ---------------------------------------------------------------------------
Render_App();
