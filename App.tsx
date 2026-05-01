import { StoreProvider, useStore } from './store';
import { NavProvider, useNav } from './Navigation';
import { LoginScreen } from './screens/LoginScreen';
import { Dashboard } from './screens/Dashboard';
import { StockScreen } from './screens/StockScreen';
import { StockQuickActions } from './screens/StockQuickActions';
import { OrdersScreen } from './screens/OrdersScreen';
import { CustomersScreen, CustomerProfileScreen } from './screens/CustomersScreen';
import {
  PricesScreen, MovementsScreen, DataScreen, UsersScreen,
  BranchesScreen, ActivityScreen, SyncScreen, SettingsScreen, ReportsScreen,
} from './screens/MoreScreens';

function Router() {
  const nav = useNav();
  const r = nav.current;
  switch (r.name) {
    case 'dashboard': return <Dashboard />;
    case 'stock': return <StockScreen />;
    case 'stockQuick': return <StockQuickActions />;
    case 'orders': return <OrdersScreen />;
    case 'customers': return <CustomersScreen />;
    case 'customerProfile': return <CustomerProfileScreen id={r.params?.id} />;
    case 'prices': return <PricesScreen />;
    case 'movements': return <MovementsScreen />;
    case 'data': return <DataScreen />;
    case 'users': return <UsersScreen />;
    case 'branches': return <BranchesScreen />;
    case 'activity': return <ActivityScreen />;
    case 'sync': return <SyncScreen />;
    case 'settings': return <SettingsScreen />;
    case 'reports': return <ReportsScreen />;
    default: return <Dashboard />;
  }
}

function Shell() {
  const { currentUser } = useStore();
  return (
    <div className="w-full h-full flex items-center justify-center bg-slate-950 overflow-hidden">
      <div className="phone-frame">
        {currentUser ? (
          <NavProvider>
            <Router />
          </NavProvider>
        ) : (
          <LoginScreen />
        )}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  );
}
