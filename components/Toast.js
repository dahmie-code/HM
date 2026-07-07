Toast.js:
// Variant -> high-contrast Tailwind treatment + leading glyph.
const VARIANTS = {
  success: {
    ring: 'ring-emerald-200',
    bar: 'bg-emerald-500',
    icon: '&#10003;', // check
    iconBg: 'bg-emerald-100 text-emerald-700',
    title: 'text-emerald-900',
  },
  info: {
    ring: 'ring-sky-200',
    bar: 'bg-sky-500',
    icon: '&#9432;', // info
    iconBg: 'bg-sky-100 text-sky-700',
    title: 'text-sky-900',
  },
  warning: {
    ring: 'ring-amber-200',
    bar: 'bg-amber-500',
    icon: '&#9888;', // warning triangle
    iconBg: 'bg-amber-100 text-amber-700',
    title: 'text-amber-900',
  },
  error: {
    ring: 'ring-rose-200',
    bar: 'bg-rose-500',
    icon: '&times;',
    iconBg: 'bg-rose-100 text-rose-700',
    title: 'text-rose-900',
  },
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

// Render a single toast banner to an HTML string.
//   options.message : string - primary alert text (required)
//   options.title   : string - optional bold heading line
//   options.variant : 'success' | 'info' | 'warning' | 'error'
//   options.id      : string - optional element id used for dismissal
export function Toast({ message = '', title = '', variant = 'info', id = '' } = {}) {
  const v = VARIANTS[variant] || VARIANTS.info;
  const idAttr = id ? ` id="${esc(id)}"` : '';

  return `
    <div${idAttr}
      role="status"
      aria-live="polite"
      data-toast
      class="pointer-events-auto flex w-full max-w-sm translate-y-2 transform items-stretch overflow-hidden rounded-lg bg-white opacity-0 shadow-xl ring-1 ${v.ring} transition-all duration-300 ease-out"
    >
      <div class="w-1.5 ${v.bar}"></div>
      <div class="flex flex-1 items-start gap-3 p-4">
        <span class="mt-0.5 flex h-7 w-7 flex-none items-center justify-center rounded-full text-sm font-bold ${v.iconBg}">${v.icon}</span>
        <div class="min-w-0 flex-1">
          ${title ? `<p class="text-sm font-bold ${v.title}">${esc(title)}</p>` : ''}
          <p class="text-sm text-slate-700">${esc(message)}</p>
        </div>
        <button
          type="button"
          data-toast-dismiss
          aria-label="Dismiss notification"
          class="ml-1 flex-none rounded p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 focus:outline-none focus:ring-2 focus:ring-slate-300"
        >&times;</button>
      </div>
    </div>
  `;
}

// ---- Imperative helper ------------------------------------------------------

// Ensure a fixed top-right region exists to stack toasts within.
function ensureRegion() {
  let region = document.getElementById('toast-region');
  if (!region) {
    region = document.createElement('div');
    region.id = 'toast-region';
    region.className =
      'pointer-events-none fixed top-4 right-4 z-50 flex flex-col items-end gap-2';
    document.body.appendChild(region);
  }
  return region;
}

// Mount a self-dismissing toast. Returns a dismiss() function for manual close.
//   options.duration : number - auto-dismiss delay in ms (default 3200)
export function showToast({
  message = '',
  title = '',
  variant = 'info',
  duration = 3200,
} = {}) {
  const region = ensureRegion();
  const id = `toast-${Date.now()}-${Math.floor(Math.random() * 1e4)}`;

  region.insertAdjacentHTML(
    'beforeend',
    Toast({ message, title, variant, id }),
  );
  const el = document.getElementById(id);

  // Glide in on the next frame so the transition has a starting state.
  requestAnimationFrame(() => {
    el.classList.remove('translate-y-2', 'opacity-0');
    el.classList.add('translate-y-0', 'opacity-100');
  });

  let timer = null;
  const dismiss = () => {
    if (timer) clearTimeout(timer);
    el.classList.add('translate-y-2', 'opacity-0');
    el.addEventListener('transitionend', () => el.remove(), { once: true });
  };

  el.querySelector('[data-toast-dismiss]')?.addEventListener('click', dismiss);
  if (duration > 0) timer = setTimeout(dismiss, duration);

  return dismiss;
}

export default Toast;
