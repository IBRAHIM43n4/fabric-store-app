import { useState } from 'react';
import { useStore } from '../store';
import { useNav } from '../Navigation';
import { Header, Card, Button, Modal, Input, Select, Toast, EmptyState, Badge } from '../UI';
import { uid, nowIso } from '../db';
import type { MovementType, CartItem } from '../types';

type TabType = 'in' | 'out' | 'return' | 'transfer' | 'edit';

const TAB_LABELS: Record<TabType, string> = { in: '⬇️ وارد', out: '⬆️ صادر', return: '↩️ مرتجع', transfer: '🔄 تحويل', edit: '✏️ تعديل' };
const TAB_COLORS: Record<TabType, string> = {
  in: 'bg-emerald-500', out: 'bg-red-500', return: 'bg-amber-500', transfer: 'bg-blue-500', edit: 'bg-purple-500'
};

export function StockQuickActions() {
  const { db, setDB, currentUser, currentBranchId, logActivity, can, smartAddStock } = useStore();
  const nav = useNav();
  const branchId = currentBranchId();
  const prefill = nav.current.params?.prefill;

  const [activeTab, setActiveTab] = useState<TabType>(nav.current.params?.tab || 'in');
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [showCart, setShowCart] = useState(false);
  const [showForm, setShowForm] = useState(!!prefill);

  // Form state
  const [selItem, setSelItem] = useState(prefill?.ItemID || '');
  const [selColor, setSelColor] = useState(prefill?.ColorID || '');
  const [selUnit, setSelUnit] = useState(prefill?.UnitID || '');
  const [selSource, setSelSource] = useState(prefill?.SourceID || '');
  const [poolNo, setPoolNo] = useState(prefill?.PoolNo || '');
  const [qty, setQty] = useState(prefill?.Currentqty?.toString() || '');
  const [rolls, setRolls] = useState(prefill?.CurrentRolls?.toString() || '');
  const [note, setNote] = useState('');
  const [transferToBranch, setTransferToBranch] = useState('');
  const [editStockId, setEditStockId] = useState(prefill?.ID || '');
  const [newItemName, setNewItemName] = useState('');
  const [newColorName, setNewColorName] = useState('');
  const [newUnitName, setNewUnitName] = useState('');
  const [newSourceName, setNewSourceName] = useState('');

  const myItems = db.items.filter(i => !branchId || i.BranchID === branchId);
  const myColors = db.colors.filter(c => !branchId || c.BranchID === branchId);
  const myUnits = db.units.filter(u => !branchId || u.BranchID === branchId);
  const mySources = db.sources.filter(s => !branchId || s.BranchID === branchId);

  const myStock = db.stock.filter(s => !branchId || s.BranchID === branchId).filter(s => {
    if (!search) return true;
    const item = db.items.find(i => i.ID === s.ItemID);
    const color = db.colors.find(c => c.ID === s.ColorID);
    return item?.Name.includes(search) || color?.Name.includes(search) || s.PoolNo.includes(search);
  });

  const resetForm = () => {
    setSelItem(''); setSelColor(''); setSelUnit(''); setSelSource('');
    setPoolNo(''); setQty(''); setRolls(''); setNote(''); setTransferToBranch('');
    setEditStockId(''); setNewItemName(''); setNewColorName(''); setNewUnitName(''); setNewSourceName('');
  };

  const openFormForStock = (s: any, tab: TabType) => {
    setActiveTab(tab);
    setSelItem(s.ItemID); setSelColor(s.ColorID); setSelUnit(s.UnitID);
    setSelSource(s.SourceID); setPoolNo(s.PoolNo);
    setQty(s.Currentqty.toString()); setRolls(s.CurrentRolls.toString());
    setEditStockId(s.ID); setNote('');
    setShowForm(true);
  };

  const addQuickItem = (id: string, name: string) => {
    if (!name.trim()) return;
    const newId = uid(id);
    if (id === 'I') { setDB(d => ({ ...d, items: [...d.items, { ID: newId, Name: name, BranchID: branchId || 'B1' }] })); setSelItem(newId); setNewItemName(''); }
    else if (id === 'C') { setDB(d => ({ ...d, colors: [...d.colors, { ID: newId, Name: name, BranchID: branchId || 'B1' }] })); setSelColor(newId); setNewColorName(''); }
    else if (id === 'U') { setDB(d => ({ ...d, units: [...d.units, { ID: newId, Name: name, BranchID: branchId || 'B1' }] })); setSelUnit(newId); setNewUnitName(''); }
    else if (id === 'S') { setDB(d => ({ ...d, sources: [...d.sources, { ID: newId, Name: name, BranchID: branchId || 'B1' }] })); setSelSource(newId); setNewSourceName(''); }
  };

  const handleAddToCart = () => {
    if (!selItem || !selColor || !selUnit || !qty) { setToast('⚠️ يرجى تعبئة الحقول المطلوبة'); return; }
    const cartItem: CartItem = {
      tempID: uid('CT'), ItemID: selItem, ColorID: selColor, UnitID: selUnit,
      SourceID: selSource, PoolNo: poolNo, Qty: +qty, Rolls: +(rolls||0),
      Type: activeTab as MovementType, Note: note,
    };
    setCart(prev => [...prev, cartItem]);
    setToast('✅ أُضيف إلى السلة');
    resetForm();
    setShowForm(false);
  };

  const handleConfirmCart = () => {
    if (cart.length === 0) { setToast('السلة فارغة'); return; }
    const bId = branchId || 'B1';
    cart.forEach(item => {
      const moveId = uid('MV');
      const now = nowIso();
      // Movement log
      setDB(d => ({
        ...d,
        movements: [{ MoveID: moveId, ItemID: item.ItemID, ColorID: item.ColorID, UnitID: item.UnitID, SourceID: item.SourceID, PoolNo: item.PoolNo, Qty: item.Qty, Rolls: item.Rolls, Type: item.Type, Note: item.Note, Date: now, BranchID: bId, UserID: currentUser?.UserID || '' }, ...d.movements],
      }));

      if (item.Type === 'in') {
        smartAddStock({ ID: uid('ST'), ItemID: item.ItemID, ColorID: item.ColorID, UnitID: item.UnitID, PoolNo: item.PoolNo, Currentqty: item.Qty, CurrentRolls: item.Rolls, SourceID: item.SourceID, MoveID: moveId, BranchID: bId, Date: now, Note: item.Note, SyncStatus: 'pending' });
        // Auto-close matching orders
        setDB(d => ({
          ...d,
          orders: d.orders.map(o =>
            o.ItemID === item.ItemID && o.ColorID === item.ColorID && (o.PoolNo === item.PoolNo || !o.PoolNo) && o.Status === 'ordered'
              ? { ...o, Status: 'received' as const }
              : o
          ),
        }));
      } else if (item.Type === 'out' || item.Type === 'return') {
        setDB(d => {
          const existing = d.stock.find(s => s.ItemID === item.ItemID && s.ColorID === item.ColorID && s.PoolNo === item.PoolNo && s.BranchID === bId);
          if (!existing) return d;
          const newQty = item.Type === 'out' ? existing.Currentqty - item.Qty : existing.Currentqty + item.Qty;
          if (item.Type === 'out' && newQty < 0) { setToast('❌ الكمية غير كافية في المخزن'); return d; }
          return { ...d, stock: d.stock.map(s => s.ID === existing.ID ? { ...s, Currentqty: newQty, CurrentRolls: s.CurrentRolls - (item.Type === 'out' ? item.Rolls : -item.Rolls), SyncStatus: 'pending' } : s) };
        });
      } else if (item.Type === 'transfer') {
        // remove from source, add to target
        setDB(d => {
          const existing = d.stock.find(s => s.ItemID === item.ItemID && s.ColorID === item.ColorID && s.PoolNo === item.PoolNo && s.BranchID === bId);
          if (!existing) return d;
          if (existing.Currentqty < item.Qty) { setToast('❌ الكمية غير كافية للتحويل'); return d; }
          return {
            ...d,
            stock: [
              ...d.stock.map(s => s.ID === existing.ID ? { ...s, Currentqty: s.Currentqty - item.Qty, CurrentRolls: s.CurrentRolls - item.Rolls, SyncStatus: 'pending' as const } : s),
              { ID: uid('ST'), ItemID: item.ItemID, ColorID: item.ColorID, UnitID: item.UnitID, PoolNo: item.PoolNo, Currentqty: item.Qty, CurrentRolls: item.Rolls, SourceID: item.SourceID, MoveID: moveId, BranchID: transferToBranch || bId, Date: now, Note: item.Note, SyncStatus: 'pending' as const },
            ],
          };
        });
      } else if (item.Type === 'edit') {
        setDB(d => ({
          ...d,
          stock: d.stock.map(s => s.ID === editStockId ? { ...s, ItemID: item.ItemID, ColorID: item.ColorID, UnitID: item.UnitID, SourceID: item.SourceID, PoolNo: item.PoolNo, Currentqty: item.Qty, CurrentRolls: item.Rolls, Note: item.Note, SyncStatus: 'pending' } : s),
        }));
      }
      logActivity(`حركة ${TAB_LABELS[item.Type]}`, `صنف: ${item.ItemID} | كمية: ${item.Qty}`);
    });
    // auto-order check
    checkAutoOrders();
    setCart([]);
    setShowCart(false);
    setToast(`✅ تم تنفيذ ${cart.length} حركة بنجاح`);
  };

  const checkAutoOrders = () => {
    const bId = branchId || 'B1';
    db.stock.filter(s => (!branchId || s.BranchID === branchId) && s.Currentqty < db.settings.lowStockThreshold).forEach(s => {
      const exists = db.orders.find(o => o.ItemID === s.ItemID && o.ColorID === s.ColorID && o.Status === 'pending');
      if (!exists) {
        setDB(d => ({
          ...d,
          orders: [{ OrderID: uid('ORD'), BranchID: bId, ItemID: s.ItemID, ColorID: s.ColorID, RequestedQty: d.settings.defaultOrderQty, Status: 'pending', Note: 'طلبية تلقائية - نقص مخزون', CreatedDate: nowIso(), CreatedBy: currentUser?.UserID || '', PoolNo: s.PoolNo }, ...d.orders],
        }));
      }
    });
  };

  const handleDeleteStock = (id: string) => {
    if (!confirm('هل تريد حذف هذا السجل؟')) return;
    setDB(d => ({ ...d, stock: d.stock.filter(s => s.ID !== id) }));
    logActivity('حذف مخزون', id);
    setToast('🗑️ تم الحذف');
  };

  const handleShare = () => {
    const text = myStock.map(s => {
      const item = db.items.find(i => i.ID === s.ItemID)?.Name || '';
      const color = db.colors.find(c => c.ID === s.ColorID)?.Name || '';
      return `${item} | ${color} | حوض:${s.PoolNo} | ${s.Currentqty} وحدة`;
    }).join('\n');
    if (navigator.share) navigator.share({ title: 'المخزون', text });
    else navigator.clipboard?.writeText(text);
  };

  return (
    <div className="flex flex-col h-full app-bg" dir="rtl">
      <Header
        title="الحركات السريعة"
        onBack={() => nav.pop()}
        right={
          <div className="flex gap-2 items-center">
            {cart.length > 0 && (
              <button onClick={() => setShowCart(true)} className="relative text-white/90 text-lg">
                🛒
                <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[9px] w-4 h-4 rounded-full flex items-center justify-center">{cart.length}</span>
              </button>
            )}
            <button onClick={handleShare} className="text-white/90 text-lg">📤</button>
          </div>
        }
      />

      {/* Tabs */}
      <div className="flex gap-1 px-3 pt-3 shrink-0 overflow-x-auto pb-1">
        {(Object.keys(TAB_LABELS) as TabType[]).map(t => (
          <button key={t} onClick={() => { setActiveTab(t); resetForm(); setShowForm(false); }}
            className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold text-white transition ${activeTab === t ? TAB_COLORS[t] : 'app-surface-2 app-text-dim'}`}>
            {TAB_LABELS[t]}
          </button>
        ))}
      </div>

      {/* Search + Add */}
      <div className="px-3 pt-2 pb-1 shrink-0 flex gap-2">
        <input value={search} onChange={e => setSearch(e.target.value)}
          placeholder="🔍 بحث..."
          className="flex-1 app-surface-2 app-text rounded-lg px-3 py-2 text-sm border app-border outline-none" />
        {can('stock', 'add') && (
          <button onClick={() => { resetForm(); setShowForm(true); }}
            className="app-primary px-3 py-2 rounded-lg text-sm font-bold shrink-0">+ جديد</button>
        )}
      </div>

      {/* Stock List */}
      <div className="flex-1 scroll-y px-3 pb-4 space-y-2">
        {myStock.length === 0 && <EmptyState icon="⚡" text="لا يوجد مخزون" />}
        {myStock.map(s => {
          const item = db.items.find(i => i.ID === s.ItemID);
          const color = db.colors.find(c => c.ID === s.ColorID);
          const isLow = s.Currentqty < db.settings.lowStockThreshold;
          return (
            <Card key={s.ID}>
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm app-text">{item?.Name}</span>
                    {isLow && <Badge color="red">ناقص</Badge>}
                  </div>
                  <div className="text-xs app-text-dim mt-0.5">🎨 {color?.Name} | 🏊 {s.PoolNo}</div>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span className={`text-lg font-bold ${isLow ? 'text-red-400' : 'text-emerald-400'}`}>{s.Currentqty}</span>
                  <div className="flex gap-1">
                    {(['in','out','return','transfer','edit'] as TabType[]).map(t => (
                      <button key={t} onClick={() => openFormForStock(s, t)}
                        className={`${TAB_COLORS[t]} text-white text-[9px] px-1.5 py-0.5 rounded`}>
                        {t === 'in' ? '↓' : t === 'out' ? '↑' : t === 'return' ? '↩' : t === 'transfer' ? '⇄' : '✏️'}
                      </button>
                    ))}
                    {can('stock', 'delete') && (
                      <button onClick={() => handleDeleteStock(s.ID)} className="bg-red-700 text-white text-[9px] px-1.5 py-0.5 rounded">🗑</button>
                    )}
                  </div>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Movement Form Modal */}
      <Modal open={showForm} onClose={() => setShowForm(false)} title={`${TAB_LABELS[activeTab]} - إدخال حركة`}
        footer={
          <div className="flex gap-2">
            <Button onClick={handleAddToCart} className="flex-1">+ أضف للسلة</Button>
            <Button onClick={() => setShowForm(false)} variant="ghost">إلغاء</Button>
          </div>
        }>
        <div className="space-y-3">
          {/* Item */}
          <div>
            <Select label="الصنف *" value={selItem} onChange={setSelItem}
              options={myItems.map(i => ({ value: i.ID, label: i.Name }))} />
            <div className="flex gap-1 mt-1">
              <input value={newItemName} onChange={e => setNewItemName(e.target.value)} placeholder="إضافة صنف جديد..."
                className="flex-1 app-surface-2 app-text rounded px-2 py-1 text-xs border app-border" />
              <button onClick={() => addQuickItem('I', newItemName)} className="app-primary px-2 py-1 rounded text-xs">+</button>
            </div>
          </div>
          {/* Color */}
          <div>
            <Select label="اللون *" value={selColor} onChange={setSelColor}
              options={myColors.map(c => ({ value: c.ID, label: c.Name }))} />
            <div className="flex gap-1 mt-1">
              <input value={newColorName} onChange={e => setNewColorName(e.target.value)} placeholder="إضافة لون جديد..."
                className="flex-1 app-surface-2 app-text rounded px-2 py-1 text-xs border app-border" />
              <button onClick={() => addQuickItem('C', newColorName)} className="app-primary px-2 py-1 rounded text-xs">+</button>
            </div>
          </div>
          {/* Unit */}
          <div>
            <Select label="الوحدة *" value={selUnit} onChange={setSelUnit}
              options={myUnits.map(u => ({ value: u.ID, label: u.Name }))} />
            <div className="flex gap-1 mt-1">
              <input value={newUnitName} onChange={e => setNewUnitName(e.target.value)} placeholder="إضافة وحدة جديدة..."
                className="flex-1 app-surface-2 app-text rounded px-2 py-1 text-xs border app-border" />
              <button onClick={() => addQuickItem('U', newUnitName)} className="app-primary px-2 py-1 rounded text-xs">+</button>
            </div>
          </div>
          {/* Source */}
          <div>
            <Select label="الجهة" value={selSource} onChange={setSelSource}
              options={mySources.map(s => ({ value: s.ID, label: s.Name }))} />
            <div className="flex gap-1 mt-1">
              <input value={newSourceName} onChange={e => setNewSourceName(e.target.value)} placeholder="إضافة جهة جديدة..."
                className="flex-1 app-surface-2 app-text rounded px-2 py-1 text-xs border app-border" />
              <button onClick={() => addQuickItem('S', newSourceName)} className="app-primary px-2 py-1 rounded text-xs">+</button>
            </div>
          </div>
          <Input label="رقم الحوض" value={poolNo} onChange={setPoolNo} placeholder="P001" />
          <div className="grid grid-cols-2 gap-2">
            <Input label="الكمية *" value={qty} onChange={setQty} type="number" />
            <Input label="عدد الأتواب" value={rolls} onChange={setRolls} type="number" />
          </div>
          {activeTab === 'transfer' && (
            <Select label="تحويل إلى فرع" value={transferToBranch} onChange={setTransferToBranch}
              options={db.branches.filter(b => b.BranchID !== branchId).map(b => ({ value: b.BranchID, label: b.BranchName }))} />
          )}
          <Input label="ملاحظة" value={note} onChange={setNote} placeholder="ملاحظات اختيارية..." />
        </div>
      </Modal>

      {/* Cart Modal */}
      <Modal open={showCart} onClose={() => setShowCart(false)} title={`🛒 السلة (${cart.length})`}
        footer={
          <div className="flex gap-2">
            <Button onClick={handleConfirmCart} variant="success" className="flex-1">✅ تأكيد الكل</Button>
            <Button onClick={() => setCart([])} variant="danger">🗑️ إفراغ</Button>
          </div>
        }>
        <div className="space-y-2">
          {cart.length === 0 && <EmptyState icon="🛒" text="السلة فارغة" />}
          {cart.map(item => {
            const iName = db.items.find(i => i.ID === item.ItemID)?.Name || item.ItemID;
            const cName = db.colors.find(c => c.ID === item.ColorID)?.Name || '';
            return (
              <Card key={item.tempID}>
                <div className="flex justify-between items-center">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-bold text-white px-2 py-0.5 rounded ${TAB_COLORS[item.Type]}`}>{TAB_LABELS[item.Type]}</span>
                      <span className="text-sm app-text font-semibold">{iName}</span>
                    </div>
                    <div className="text-xs app-text-dim mt-0.5">🎨 {cName} | 🏊 {item.PoolNo} | {item.Qty} وحدة</div>
                  </div>
                  <button onClick={() => setCart(c => c.filter(x => x.tempID !== item.tempID))} className="text-red-400 text-lg">×</button>
                </div>
              </Card>
            );
          })}
        </div>
      </Modal>

      {toast && <Toast message={toast} onClose={() => setToast('')} />}
    </div>
  );
}
