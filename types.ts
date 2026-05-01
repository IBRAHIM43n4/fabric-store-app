export type UserType = 'admin' | 'branch_manager' | 'branch_sales' | 'branch_user';
export type ScreenKey = 'stock' | 'orders' | 'reports' | 'customers' | 'prices' | 'movements' | 'data' | 'users' | 'branches' | 'activity' | 'sync' | 'settings';
export type ActionKey = 'add' | 'edit' | 'delete' | 'export' | 'import' | 'reset';

export interface Permissions {
  screens: ScreenKey[];
  actions: ActionKey[];
  canHost?: boolean;
}

export interface Branch {
  BranchID: string;
  BranchName: string;
  BranchCode: string;
  ManagerName: string;
  Location: string;
  CreatedDate: string;
}

export interface User {
  UserID: string;
  Username: string;
  Password: string;
  DisplayName: string;
  UserType: UserType;
  BranchID: string | null;
  Permissions: Permissions;
  LastLogin: string | null;
  CreatedBy: string | null;
}

export interface Item {
  ID: string;
  Name: string;
  BranchID: string;
}
export interface Color { ID: string; Name: string; BranchID: string; }
export interface Unit { ID: string; Name: string; BranchID: string; }
export interface Source { ID: string; Name: string; BranchID: string; }

export interface StockRecord {
  ID: string;
  ItemID: string;
  ColorID: string;
  UnitID: string;
  PoolNo: string;
  Currentqty: number;
  CurrentRolls: number;
  SourceID: string;
  MoveID: string;
  BranchID: string;
  Date: string;
  Note: string;
  SyncStatus: 'pending' | 'synced';
}

export interface ItemPrice {
  PriceID: string;
  ItemID: string;
  SellPrice: number;
  LastUpdate: string;
  BranchID: string;
}

export interface Order {
  OrderID: string;
  BranchID: string;
  ItemID: string;
  ColorID: string;
  RequestedQty: number;
  Status: 'pending' | 'ordered' | 'received';
  Note: string;
  CreatedDate: string;
  CreatedBy: string;
  PoolNo?: string;
}

export interface Customer {
  CustID: string;
  CustName: string;
  FactoryName: string;
  Phone: string;
  SocialMedia: string;
  Address: string;
  RawMaterials: string;
  FinishingType: string;
  MainNotes: string;
  CreatedDate: string;
  BranchID: string;
}

export interface FollowupLog {
  LogID: string;
  CustID: string;
  LogDate: string;
  LogDetails: string;
  NextAction: string;
}

export type MovementType = 'in' | 'out' | 'return' | 'transfer' | 'edit';

export interface Movement {
  MoveID: string;
  ItemID: string;
  ColorID: string;
  UnitID: string;
  SourceID: string;
  PoolNo: string;
  Qty: number;
  Rolls: number;
  Type: MovementType;
  Note: string;
  Date: string;
  BranchID: string;
  UserID: string;
}

export interface ActivityLog {
  ID: string;
  UserID: string;
  UserName: string;
  Action: string;
  Details: string;
  Date: string;
  BranchID: string | null;
}

export interface AppSettings {
  theme: string;
  lowStockThreshold: number;
  defaultOrderQty: number;
  fontSize: number;
  uiScale: number;
}

export interface CartItem {
  tempID: string;
  ItemID: string;
  ColorID: string;
  UnitID: string;
  SourceID: string;
  PoolNo: string;
  Qty: number;
  Rolls: number;
  Type: MovementType;
  Note: string;
}

export interface Database {
  branches: Branch[];
  users: User[];
  items: Item[];
  colors: Color[];
  units: Unit[];
  sources: Source[];
  stock: StockRecord[];
  prices: ItemPrice[];
  orders: Order[];
  customers: Customer[];
  followups: FollowupLog[];
  movements: Movement[];
  activities: ActivityLog[];
  settings: AppSettings;
}
