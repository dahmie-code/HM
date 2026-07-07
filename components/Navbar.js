Navbar.js:
export const NAV_TABS = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'inventory', label: 'Inventory' },
  { key: 'usage', label: 'Usage' },
  { key: 'locations', label: 'Locations' },
  { key: 'reports', label: 'Reports' },
];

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

export function Navbar(activeTab) {
  const buttons = NAV_TABS.map((tab) => {
    const isActive = tab.key === activeTab;
    const base =
      'rounded-md px-3.5 py-2 text-sm font-semibold transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-white/70';
    const state = isActive
      ? 'bg-white text-sky-700 shadow-sm'
      : 'text-sky-50 hover:bg-white/15 hover:text-white';
    return `
      <button
        type="button"
        data-nav-tab="${esc(tab.key)}"
        aria-current="${isActive ? 'page' : 'false'}"
        class="${base} ${state}"
      >${esc(tab.label)}</button>
    `;
  }).join('');

  return `
    <header class="sticky top-0 z-30 bg-gradient-to-r from-sky-700 to-sky-600 text-white shadow-lg">
      <div class="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5">
        <div class="flex items-center gap-3">
          <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-xl font-bold ring-1 ring-white/30 shadow-inner">
            HM
          </div>
          <h1 class="text-xl font-extrabold tracking-tight">Hope Clinic SupplyHub</h1>
        </div>

        <nav aria-label="Primary views" class="flex items-center gap-1.5">
          ${buttons}
        </nav>
      </div>
    </header>
  `;
}

export default Navbar;
