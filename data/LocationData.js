LocationData.js:
export const ULINE_BINS = {
  SMALL: {
    sku: 'S-13396',
    label: 'Small Bin',
    length: 4,
    width: 12,
    height: 4,
    dims: '4 x 12 x 4"',
  },
  MEDIUM: {
    sku: 'S-13397',
    label: 'Medium Bin',
    length: 7,
    width: 12,
    height: 4,
    dims: '7 x 12 x 4"',
  },
  LARGE: {
    sku: 'S-13398',
    label: 'Large Bin',
    length: 8.5,
    width: 12,
    height: 4,
    dims: '8.5 x 12 x 4"',
  },
  DEEP: {
    sku: 'S-13400',
    label: 'Deep Bin',
    length: 7,
    width: 18,
    height: 4,
    dims: '7 x 18 x 4"',
  },
  DEEP_LARGE: {
    sku: 'S-13401',
    label: 'Deep Large',
    length: 8.5,
    width: 18,
    height: 4,
    dims: '8.5 x 18 x 4"',
  },
  XL_DEEP: {
    sku: 'S-15647',
    label: 'XL Deep',
    length: 11,
    width: 18,
    height: 6,
    dims: '11 x 18 x 6"',
  },
};

// -----------------------------------------------------------------------------
// ZONE_METRICS
// Physical layout zones linked to designated colors and descriptions
// (sourced from image_91c997.png).
//   zone        : string - zone code
//   description : string - functional category of the zone
//   color       : string - designated color label
//   hex         : string - color hex value for UI rendering
// -----------------------------------------------------------------------------

export const ZONE_METRICS = {
  B: {
    zone: 'B',
    description: 'Wound Care',
    color: 'Blue',
    hex: '#2563eb',
  },
  C: {
    zone: 'C',
    description: 'Infection Prevention',
    color: 'Yellow',
    hex: '#eab308',
  },
  E: {
    zone: 'E',
    description: 'Procedures',
    color: 'Black',
    hex: '#1e293b',
  },
  F: {
    zone: 'F',
    description: 'Diagnostics',
    color: 'Yellow',
    hex: '#eab308',
  },
  G: {
    zone: 'G',
    description: 'Patient Care',
    color: 'Green',
    hex: '#16a34a',
  },
  H: {
    zone: 'H',
    description: 'Office',
    color: 'Black',
    hex: '#1e293b',
  },
};

SuppliesData.js:
export const initialSupplies = [
  // ---------------------------------------------------------------------------
  // Core clinic inventory items
  // ---------------------------------------------------------------------------
  {
    id: '200-69c',
    name: 'Normal Saline 15mL',
    pool: 'NP Clinic',
    zone: 'G', // Patient Care
    binSize: 'SMALL',
    quantity: 12,
    reorderLevel: 5,
    monthlyUse: 20,
    unitCost: 2.5,
    supplier: 'McKesson Medical',
    fifo: true,
    expiryTrack: true,
    infrequent: false,
    expiryDate: '2026-11-30',
  },
  {
    id: 'DY3322',
    name: 'Sterile Gauze 2x2',
    pool: 'Walk-In Clinic',
    zone: 'B', // Wound Care
    binSize: 'MEDIUM',
    quantity: 120,
    reorderLevel: 25,
    monthlyUse: 50,
    unitCost: 1.0,
    supplier: 'Dynarex',
    fifo: true,
    expiryTrack: true,
    infrequent: false,
    expiryDate: '2027-03-31',
  },
  {
    id: 'M101202A',
    name: 'Sterile Dressing Tray',
    pool: 'NP Clinic',
    zone: 'E', // Procedures
    binSize: 'LARGE',
    quantity: 8,
    reorderLevel: 3,
    monthlyUse: 6,
    unitCost: 14.75,
    supplier: 'Medline',
    fifo: true,
    expiryTrack: true,
    infrequent: false,
    expiryDate: '2026-09-15',
  },
  {
    id: '318-625749',
    name: 'Betadine Bottle',
    pool: 'Walk-In Clinic',
    zone: 'C', // Infection Prevention
    binSize: 'MEDIUM',
    quantity: 4,
    reorderLevel: 1,
    monthlyUse: 3,
    unitCost: 6.25,
    supplier: 'Avrio Health',
    fifo: false,
    expiryTrack: true,
    infrequent: false,
    expiryDate: '2026-12-31',
  },

  // ---------------------------------------------------------------------------
  // Low-frequency / high-criticality emergency supplies (infrequent: true)
  // Sourced from image_916767.png
  // ---------------------------------------------------------------------------
  {
    id: 'FA-AED-01',
    name: 'AED Defibrillator Supplies',
    pool: 'Walk-In Clinic',
    zone: 'G', // Patient Care
    binSize: 'XL_DEEP',
    quantity: 2,
    reorderLevel: 1,
    monthlyUse: 0,
    unitCost: 89.0,
    supplier: 'Zoll Medical',
    fifo: false,
    expiryTrack: true,
    infrequent: true,
    expiryDate: '2028-01-31',
  },
  {
    id: 'FA-TOUR-02',
    name: 'Tactical Tourniquets & Chest Seals',
    pool: 'Walk-In Clinic',
    zone: 'B', // Wound Care
    binSize: 'DEEP',
    quantity: 6,
    reorderLevel: 2,
    monthlyUse: 0,
    unitCost: 32.5,
    supplier: 'North American Rescue',
    fifo: false,
    expiryTrack: true,
    infrequent: true,
    expiryDate: '2029-06-30',
  },
  {
    id: 'ER-BVM-03',
    name: 'Emergency Resuscitator Bag Valve Masks',
    pool: 'NP Clinic',
    zone: 'G', // Patient Care
    binSize: 'DEEP_LARGE',
    quantity: 3,
    reorderLevel: 1,
    monthlyUse: 0,
    unitCost: 18.4,
    supplier: 'Ambu',
    fifo: false,
    expiryTrack: false,
    infrequent: true,
    expiryDate: null,
  },
];

// -----------------------------------------------------------------------------
// Tracking history seed
// Each log record schema:
//   id        : string  - unique log entry identifier
//   supplyId  : string  - referenced supply id
//   action    : string  - 'INTAKE' | 'DISPENSE' | 'ADJUST' | 'EXPIRE_CHECK'
//   delta     : number  - change in quantity (positive intake, negative dispense)
//   user      : string  - actor responsible for the entry
//   note      : string  - free-form context
//   timestamp : string  - ISO timestamp of the event
// -----------------------------------------------------------------------------

export const initialLogs = [
  {
    id: 'LOG-0001',
    supplyId: '200-69c',
    action: 'INTAKE',
    delta: 24,
    user: 'system.seed',
    note: 'Initial stock load - Normal Saline 15mL',
    timestamp: '2026-06-01T08:00:00.000Z',
  },
  {
    id: 'LOG-0002',
    supplyId: '200-69c',
    action: 'DISPENSE',
    delta: -12,
    user: 'np.clinic',
    note: 'Routine patient care draw-down',
    timestamp: '2026-06-15T13:30:00.000Z',
  },
  {
    id: 'LOG-0003',
    supplyId: 'DY3322',
    action: 'INTAKE',
    delta: 150,
    user: 'system.seed',
    note: 'Initial stock load - Sterile Gauze 2x2',
    timestamp: '2026-06-01T08:05:00.000Z',
  },
  {
    id: 'LOG-0004',
    supplyId: 'DY3322',
    action: 'DISPENSE',
    delta: -30,
    user: 'walkin.clinic',
    note: 'Wound care station restock pulls',
    timestamp: '2026-06-20T10:15:00.000Z',
  },
  {
    id: 'LOG-0005',
    supplyId: '318-625749',
    action: 'INTAKE',
    delta: 6,
    user: 'system.seed',
    note: 'Initial stock load - Betadine Bottle',
    timestamp: '2026-06-01T08:10:00.000Z',
  },
  {
    id: 'LOG-0006',
    supplyId: '318-625749',
    action: 'DISPENSE',
    delta: -2,
    user: 'walkin.clinic',
    note: 'Infection prevention prep usage',
    timestamp: '2026-06-22T09:45:00.000Z',
  },
  {
    id: 'LOG-0007',
    supplyId: 'FA-AED-01',
    action: 'EXPIRE_CHECK',
    delta: 0,
    user: 'safety.officer',
    note: 'Quarterly emergency-supply expiry audit - AED pads OK',
    timestamp: '2026-06-25T16:00:00.000Z',
  },
  {
    id: 'LOG-0008',
    supplyId: 'M101202A',
    action: 'INTAKE',
    delta: 10,
    user: 'system.seed',
    note: 'Initial stock load - Sterile Dressing Tray',
    timestamp: '2026-06-01T08:15:00.000Z',
  },
];

Index.html:
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Hope Clinic SupplyHub</title>

  <!-- Tailwind CSS cloud CDN engine -->
  <script src="https://cdn.tailwindcss.com"></script>

  <!-- Custom utility classes and native Tailwind hooks -->
  <link rel="stylesheet" href="./styles.css" />
</head>
<body class="bg-slate-50 text-slate-800 antialiased">
  <!-- Root rendering mount anchor -->
  <div id="app"></div>

  <!-- Main orchestrator script via native ES modules -->
  <script type="module" src="./app.js"></script>
</body>
</html>
server.js:
const http = require('http');
const fs = require('fs');
const path = require('path');

const HOST = '0.0.0.0';
const PORT = 3000;

// MIME-type dictionary for static asset serving
const MIME_TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
};

const ROOT_DIR = __dirname;

const server = http.createServer((req, res) => {
  // Resolve the requested URL to a file path within our directory.
  // Default to index.html for the root route.
  let urlPath = decodeURIComponent(req.url.split('?')[0]);
  if (urlPath === '/') {
    urlPath = '/index.html';
  }

  // Normalize and prevent path traversal outside ROOT_DIR.
  const safePath = path.normalize(path.join(ROOT_DIR, urlPath));
  if (!safePath.startsWith(ROOT_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('403 Forbidden');
    return;
  }

  fs.readFile(safePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('404 Not Found');
      return;
    }

    const ext = path.extname(safePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  });
});

server.listen(PORT, HOST, () => {
  console.log('HOPE CLINIC SYSTEM ACTIVE -> Network: http://0.0.0.0:3000/');
});

styles.css:

:root {
  --hope-primary: #0ea5e9;
  --hope-surface: #ffffff;
}

html {
  scroll-behavior: smooth;
}

body {
  margin: 0;
  min-height: 100vh;
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
}

/* Scrollbar modifications */
::-webkit-scrollbar {
  width: 10px;
  height: 10px;
}

::-webkit-scrollbar-track {
  background: #f1f5f9;
}

::-webkit-scrollbar-thumb {
  background: #cbd5e1;
  border-radius: 6px;
}

::-webkit-scrollbar-thumb:hover {
  background: #94a3b8;
}

/* Firefox scrollbar */
* {
  scrollbar-width: thin;
  scrollbar-color: #cbd5e1 #f1f5f9;
}

/* Custom utility classes */
.hope-surface {
  background: var(--hope-surface);
}

.hope-accent {
  color: var(--hope-primary);
}
