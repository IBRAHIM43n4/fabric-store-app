import type { Database } from './types';

const DB_KEY = 'tw_db_v2';

export function uid(prefix = 'X') {
  return `${prefix}${Date.now()}${Math.random().toString(36).slice(2, 7)}`;
}

export function nowIso() {
  return new Date().toISOString();
}

const defaultDB: Database = {
  branches: [
    { BranchID: 'B1', BranchName: 'الفرع الرئيسي', BranchCode: 'MAIN', ManagerName: 'محمد أحمد', Location: 'القاهرة', CreatedDate: '2024-01-01' },
    { BranchID: 'B2', BranchName: 'فرع الإسكندرية', BranchCode: 'ALX', ManagerName: 'علي حسن', Location: 'الإسكندرية', CreatedDate: '2024-01-15' },
  ],
  users: [
    {
      UserID: 'U1', Username: 'admin', Password: '1234', DisplayName: 'المدير العام',
      UserType: 'admin', BranchID: null,
      Permissions: { screens: ['stock','orders','reports','customers','prices','movements','data','users','branches','activity','sync','settings'], actions: ['add','edit','delete','export','import','reset'], canHost: true },
      LastLogin: null, CreatedBy: null
    },
    {
      UserID: 'U2', Username: 'manager1', Password: '1234', DisplayName: 'مدير فرع القاهرة',
      UserType: 'branch_manager', BranchID: 'B1',
      Permissions: { screens: ['stock','orders','reports','customers','prices','movements','data','activity'], actions: ['add','edit','delete','export'], canHost: true },
      LastLogin: null, CreatedBy: 'U1'
    },
    {
      UserID: 'U3', Username: 'sales1', Password: '1234', DisplayName: 'مندوب مبيعات',
      UserType: 'branch_sales', BranchID: 'B1',
      Permissions: { screens: ['stock','orders','customers','prices'], actions: ['add','export'], canHost: false },
      LastLogin: null, CreatedBy: 'U1'
    },
  ],
  items: [
    { ID: 'I1', Name: 'قماش قطن', BranchID: 'B1' },
    { ID: 'I2', Name: 'قماش بوليستر', BranchID: 'B1' },
    { ID: 'I3', Name: 'حرير طبيعي', BranchID: 'B2' },
  ],
  colors: [
    { ID: 'C1', Name: 'أبيض', BranchID: 'B1' },
    { ID: 'C2', Name: 'أسود', BranchID: 'B1' },
    { ID: 'C3', Name: 'أحمر', BranchID: 'B1' },
    { ID: 'C4', Name: 'أزرق', BranchID: 'B2' },
  ],
  units: [
    { ID: 'UN1', Name: 'متر', BranchID: 'B1' },
    { ID: 'UN2', Name: 'كيلو', BranchID: 'B1' },
    { ID: 'UN3', Name: 'لفة', BranchID: 'B1' },
  ],
  sources: [
    { ID: 'S1', Name: 'مورد القاهرة', BranchID: 'B1' },
    { ID: 'S2', Name: 'مورد الإسكندرية', BranchID: 'B2' },
  ],
  stock: [
    { ID: 'ST1', ItemID: 'I1', ColorID: 'C1', UnitID: 'UN1', PoolNo: 'P001', Currentqty: 150, CurrentRolls: 5, SourceID: 'S1', MoveID: '', BranchID: 'B1', Date: '2024-01-10', Note: '', SyncStatus: 'synced' },
    { ID: 'ST2', ItemID: 'I2', ColorID: 'C2', UnitID: 'UN1', PoolNo: 'P002', Currentqty: 80, CurrentRolls: 3, SourceID: 'S1', MoveID: '', BranchID: 'B1', Date: '2024-01-12', Note: '', SyncStatus: 'synced' },
    { ID: 'ST3', ItemID: 'I3', ColorID: 'C4', UnitID: 'UN3', PoolNo: 'P003', Currentqty: 20, CurrentRolls: 2, SourceID: 'S2', MoveID: '', BranchID: 'B2', Date: '2024-01-15', Note: '', SyncStatus: 'synced' },
  ],
  prices: [
    { PriceID: 'PR1', ItemID: 'I1', SellPrice: 45, LastUpdate: '2024-01-10', BranchID: 'B1' },
    { PriceID: 'PR2', ItemID: 'I2', SellPrice: 30, LastUpdate: '2024-01-12', BranchID: 'B1' },
  ],
  orders: [],
  customers: [
    { CustID: 'CU1', CustName: 'أحمد محمود', FactoryName: 'مصنع النيل', Phone: '01012345678', SocialMedia: '@ahmed_nile', Address: 'القاهرة، مدينة نصر', RawMaterials: 'قطن - بوليستر', FinishingType: 'مطبوع', MainNotes: 'عميل مميز', CreatedDate: '2024-01-05', BranchID: 'B1' },
  ],
  followups: [],
  movements: [],
  activities: [],
  settings: {
    theme: 'dark',
    lowStockThreshold: 50,
    defaultOrderQty: 100,
    fontSize: 14,
    uiScale: 1,
  },
};

export function loadDB(): Database {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) return defaultDB;
    const parsed = JSON.parse(raw);
    // merge settings to ensure new keys exist
    return {
      ...defaultDB,
      ...parsed,
      settings: { ...defaultDB.settings, ...(parsed.settings || {}) },
    };
  } catch {
    return defaultDB;
  }
}

export function saveDB(db: Database) {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch { /* ignore */ }
}

export function resetDB(): Database {
  localStorage.removeItem(DB_KEY);
  return defaultDB;
}
