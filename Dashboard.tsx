import { useStore } from '../store';
import { useNav } from '../Navigation';
import type { ScreenKey } from '../types';

interface MenuItem { key: ScreenKey | 'dashboard'; label: string; icon: string; color: string; route: string; }

const allMenu: MenuItem[] = [
  { key: 'stock', label: 'المخزون', icon: '📦', color: 'from-blue-500 to-blue-700', route: 'stock' },
  { key: 'movements', label: 'حركات سريعة', icon: '⚡', color: 'from-amber-500 to-orange-600', route: 'stockQuick' },
  { key: 'orders', label: 'الطلبيات', icon: '📋', color: 'from-emerald-500 to-emerald-700', route: 'orders' },
  { key: 'prices', label: 'الأسعار', icon: '💰', color: 'from-yellow-500 to-amber-600', route: 'prices' },
  { key: 'customers', label: 'العملاء', icon: '👥', color: 'from-purple-500 to-purple-700', route: 'customers' },
  { key: 'reports', label: 'التقارير', icon: '📊', color: 'from-pink-500 to-rose-600', route: 'reports' },
  { key: 'data', label: 'إدارة البيانات', icon: '🗂️', color: 'from-cyan-500 to-cyan-700', route: 'data' },
  { key: 'branches', label: 'الفروع', icon: '🏢', color: 'from-indigo-500 to-indigo-700', route: 'branches' },
  { key: 'users', label: 'المستخدمين', icon: '🔐', color: 'from-red-500 to-red-700', route: 'users' },
  { key: 'activity', label: 'نشاط المستخدمين', icon: '👁️', color: 'from-teal-500 to-teal-700', route: 'activity' },
  { key: 'sync', label: 'حالة المزامنة', icon: '☁️', color: 'from-sky-500 to-blue-600', route: 'sync' },
  { key: 'settings', label: 'الإعدادات', icon: '⚙️', color: 'from-slate-500 to-slate-700', route: 'settings' },
];

export function Dashboard() {
  const { currentUser, db, logout, can, currentBranchId, connectedPeers, isHosting } = useStore();
  const nav = useNav();

  if (!currentUser) return null;

  const branchId = currentBranchId();
  const visibleMenu = allMenu.filter(m => m.key === 'dashboard' || can(m.key as ScreenKey));

  const myStock = db.stock.filter(s => !branchId || s.BranchID === branchId);
  const totalQty = myStock.reduce((a, s) => a + s.Currentqty, 0);
  const lowItems = myStock.filter(s => s.Currentqty < db.settings.lowStockThreshold).length;
  const pendingOrders = db.orders.filter(o => (!branchId || o.BranchID === branchId) && o.Status !== 'received').length;
  const branchName = currentUser.UserType === 'admin' ? 'كل الفروع' : (db.branches.find(b => b.BranchID === branchId)?.BranchName || '—');

  return (
    <div className="flex flex-col h-full app-bg" dir="rtl">
      {/* Header */}
      <div className="app-primary px-4 pt-4 pb-6 shadow-lg shrink-0">
        <div className="flex items-start justify-between mb-3">
          <div>
            <p className="text-white/80 text-xs">مرحباً 👋</p>
            <h2 className="font-bold text-lg">{currentUser.DisplayName}</h2>
            <p className="text-white/70 text-xs mt-0.5">
              {currentUser.UserType === 'admin' ? '⭐ مدير عام' :
               currentUser.UserType === 'branch_manager' ? '🏢 مدير فرع' :
               currentUser.UserType === 'branch_sales' ? '🛒 بائع' : '👤 مستخدم'}
              {' · '}{branchName}
            </p>
            {(isHosting || connectedPeers.length > 0) && (
              <p className="text-white/60 text-[10px] mt-0.5">
                {isHosting ? `🟢 قائد • ${connectedPeers.length} متصل` : `🔵 متصل بالشبكة`}
              </p>
            )}
          </div>
          <button onClick={logout} className="text-white/90 text-xs bg-white/15 hover:bg-white/25 rounded-full px-3 py-1.5 flex items-center gap-1">
            <span>خروج</span> <span>🚪</span>
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="bg-white/15 backdrop-blur rounded-xl p-2 text-center">
            <div className="text-lg font-bold">{totalQty}</div>
            <div className="text-[10px] text-white/80">إجمالي الكمية</div>
          </div>
          <div className="bg-white/15 backdrop-blur rounded-xl p-2 text-center">
            <div className="text-lg font-bold text-amber-200">{lowItems}</div>
            <div className="text-[10px] text-white/80">نواقص</div>
          </div>
          <div className="bg-white/15 backdrop-blur rounded-xl p-2 text-center">
            <div className="text-lg font-bold text-emerald-200">{pendingOrders}</div>
            <div className="text-[10px] text-white/80">طلبيات</div>
          </div>
        </div>
      </div>

      {/* Menu Grid */}
      <div className="flex-1 scroll-y px-4 pt-4 pb-6">
        <div className="grid grid-cols-3 gap-3">
          {visibleMenu.map(m => (
            <button
              key={m.key}
              onClick={() => nav.push({ name: m.route as any })}
              className={`bg-gradient-to-br ${m.color} text-white rounded-2xl p-3 aspect-square flex flex-col items-center justify-center gap-1.5 shadow-md active:scale-95 transition`}
            >
              <span className="text-3xl">{m.icon}</span>
              <span className="text-[11px] font-semibold text-center leading-tight">{m.label}</span>
            </button>
          ))}
        </div>

        <div className="mt-6 text-center text-[10px] app-text-dim">
          <div>المطور: ibrahimbekheet 🚀</div>
          <div className="mt-1">v2.0.0 • P2P Sync • Offline-First</div>
        </div>
      </div>
    </div>
  );
}
