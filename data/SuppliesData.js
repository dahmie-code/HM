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
