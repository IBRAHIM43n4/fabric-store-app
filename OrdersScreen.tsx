import { useState } from 'react';
import { useStore } from '../store';
import { useNav } from '../Navigation';
import { Header, Card, Button, Modal, Input, Select, EmptyState, Toast } from '../UI';
import { uid, nowIso } from '../db';

type TabType = 'pending' | 'ordered' | 'received';

export function OrdersScreen() {
  const { db, setDB, currentUser, can, currentBranchId, logActivity, smartAddStock } = useStore();
  const nav = useNav();
  const branchId = currentBranchId();
  const [tab, setTab] = useState<TabType>('pending');
  const [toast, setToast] = useState('');

  // Dialogs
  const [showOrderDlg, setShowOrderDlg] = useState(false);
  const [showReceiveDlg, setShowReceiveDlg] = useState(false);
  const [showAddDlg, setShowAddDlg] = useState(false);
  const [selOrder, setSelOrder] = useState<any>(null);

  // Order dialog state
  const [ordItemId, setOrdItemId] = useState('');
  const [ordColorId, setOrdColorId] = useState('');
  const [ordQty, setOrdQty] = useState('');
  const [ordNote, setOrdNote] = useState('');

  // Receive dialog state
  const [recQty, setRecQty] = useState('');
  const [recPool, setRecPool] = useState('');
  const [recNote, setRecNote] = useState('');

  // Add dialog state
  const [addItemId, setAddItemId] = useState('');
  const [addColorId, setAddColorId] = useState('');
  const [addQty, setAddQty] = useState('');
  const [addNote, setAddNote] = useState('');

  const orders = db.orders.filter(o => {
    const matchBranch = !branchId || o.BranchID === branchId;
    return matchBranch && o.Status === tab;
  });

  const lowItems = db.stock.filter(s => (!branchId || s.BranchID === branchId) && s.Currentqty < db.settings.lowStockThreshold);

  const handleAutoOrders = () => {
    const bId = branchId || 'B1';
    let count = 0;
    lowItems.forEach(s => {
      const exists = db.orders.find(o => o.ItemID === s.ItemID && o.ColorID === s.ColorID && o.Status === 'pending');
      if (!exists) {
        setDB(d => ({
          ...d,
          orders: [{ OrderID: uid('ORD'), BranchID: bId, ItemID: s.ItemID, ColorID: s.ColorID, RequestedQty: d.settings.defaultOrderQty, Status: 'pending', Note: 'طلبية تلقائية - نقص مخزون', CreatedDate: nowIso(), CreatedBy: currentUser?.UserID || '', PoolNo: s.PoolNo }, ...d.orders],
        }));
        count++;
      }
    });
    setToast(count > 0 ? `✅ تم إنشاء ${count} طلبية تلقائية` : 'لا توجد نواقص جديدة');
  };

  const openOrderDlg = (order: any) => {
    setSelOrder(order);
    setOrdItemId(order.ItemID);
    setOrdColorId(order.ColorID);
    setOrdQty(order.RequestedQty.toString());
    setOrdNote(order.Note);
    setShowOrderDlg(true);
  };

  const confirmOrder = () => {
    if (!selOrder) return;
    setDB(d => ({
      ...d,
      orders: d.orders.map(o => o.OrderID === selOrder.OrderID
        ? { ...o, ItemID: ordItemId, ColorID: ordColorId, RequestedQty: +ordQty, Note: ordNote, Status: 'ordered' }
        : o
      ),
    }));
    logActivity('تأكيد طلبية', `${ordItemId}`);
    setShowOrderDlg(false);
    setToast('✅ تم تأكيد الطلبية');
  };

  const openReceiveDlg = (order: any) => {
    setSelOrder(order);
    setRecQty(order.RequestedQty.toString());
    setRecPool(order.PoolNo || '');
    setRecNote('');
    setShowReceiveDlg(true);
  };

  const confirmReceive = () => {
    if (!selOrder) return;
    const bId = branchId || 'B1';
    const moveId = uid('MV');
    // Smart add to stock
    smartAddStock({ ID: uid('ST'), ItemID: selOrder.ItemID, ColorID: selOrder.ColorID, UnitID: db.units[0]?.ID || 'UN1', PoolNo: recPool, Currentqty: +recQty, CurrentRolls: 0, SourceID: '', MoveID: moveId, BranchID: bId, Date: nowIso(), Note: recNote, SyncStatus: 'pending' });
    setDB(d => ({
      ...d,
      orders: d.orders.map(o => o.OrderID === selOrder.OrderID ? { ...o, Status: 'received' } : o),
      movements: [{ MoveID: moveId, ItemID: selOrder.ItemID, ColorID: selOrder.ColorID, UnitID: db.units[0]?.ID || '', SourceID: '', PoolNo: recPool, Qty: +recQty, Rolls: 0, Type: 'in', Note: recNote, Date: nowIso(), BranchID: bId, UserID: currentUser?.UserID || '' }, ...d.movements],
    }));
    logActivity('استلام طلبية', `${selOrder.ItemID} | كمية: ${recQty}`);
    setShowReceiveDlg(false);
    setToast('✅ تم الاستلام وتحديث المخزون');
  };

  const addOrder = () => {
    if (!addItemId || !addColorId) { setToast('يرجى اختيار الصنف واللون'); return; }
    setDB(d => ({
      ...d,
      orders: [{ OrderID: uid('ORD'), BranchID: branchId || 'B1', ItemID: addItemId, ColorID: addColorId, RequestedQty: +addQty || d.settings.defaultOrderQty, Status: 'pending', Note: addNote, CreatedDate: nowIso(), CreatedBy: currentUser?.UserID || '' }, ...d.orders],
    }));
    setShowAddDlg(false);
    setAddItemId(''); setAddColorId(''); setAddQty(''); setAddNote('');
    setToast('✅ تمت إضافة الطلبية');
  };

  const handleShare = () => {
    const text = orders.map(o => {
      const item = db.items.find(i => i.ID === o.ItemID)?.Name || '';
      const color = db.colors.find(c => c.ID === o.ColorID)?.Name || '';
      return `${item} | ${color} | ${o.RequestedQty} | ${o.Status}`;
    }).join('\n');
    if (navigator.share) navigator.share({ title: 'الطلبيات', text });
    else navigator.clipboard?.writeText(text);
  };

  const tabCounts = {
    pending: db.orders.filter(o => (!branchId || o.BranchID === branchId) && o.Status === 'pending').length,
    ordered: db.orders.filter(o => (!branchId || o.BranchID === branchId) && o.Status === 'ordered').length,
    received: db.orders.filter(o => (!branchId || o.BranchID === branchId) && o.Status === 'received').length,
  };

  return (
    <div className="flex flex-col h-full app-bg" dir="rtl">
      <Header title="الطلبيات" onBack={() => nav.pop()}
        right={
          <div className="flex gap-2">
            <button onClick={handleShare} className="text-white/90 text-lg">📤</button>
            <button onClick={() => setShowAddDlg(true)} className="text-white/90 text-lg">➕</button>
          </div>
        }
      />

      {/* Auto Orders Button */}
      <div className="px-3 pt-3 shrink-0">
        <button onClick={handleAutoOrders}
          className="w-full bg-amber-500/20 text-amber-400 border border-amber-500/30 rounded-xl py-2.5 text-sm font-bold flex items-center justify-center gap-2">
          ⚡ إنشاء نواقص تلقائي ({lowItems.length} صنف ناقص)
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 px-3 pt-3 shrink-0">
        {([['pending','🆕 جديدة'],['ordered','📦 مؤكدة'],['received','✅ أرشيف']] as [TabType,string][]).map(([t,l]) => (
          <button key={t} onClick={() => setTab(t)}
            className={`flex-1 py-2 rounded-xl text-xs font-bold relative ${tab === t ? 'app-primary' : 'app-surface-2 app-text-dim'}`}>
            {l}
            {tabCounts[t] > 0 && <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[9px] w-4 h-4 rounded-full flex items-center justify-center">{tabCounts[t]}</span>}
          </button>
        ))}
      </div>

      <div className="flex-1 scroll-y px-3 pt-3 pb-4 space-y-2">
        {orders.length === 0 && <EmptyState icon="📋" text="لا توجد طلبيات" />}
        {orders.map(o => {
          const item = db.items.find(i => i.ID === o.ItemID);
          const color = db.colors.find(c => c.ID === o.ColorID);
          return (
            <Card key={o.OrderID}>
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <div className="font-semibold text-sm app-text">{item?.Name || '—'}</div>
                  <div className="text-xs app-text-dim mt-0.5">🎨 {color?.Name} | 📦 {o.RequestedQty} وحدة</div>
                  {o.Note && <p className="text-[11px] app-text-dim mt-1">📝 {o.Note}</p>}
                  <div className="text-[10px] app-text-dim mt-1">{o.CreatedDate.split('T')[0]}</div>
                </div>
                <div className="flex flex-col gap-1 shrink-0">
                  {tab === 'pending' && (
                    <Button onClick={() => openOrderDlg(o)} className="text-xs py-1 px-2">تأكيد ✓</Button>
                  )}
                  {tab === 'ordered' && (
                    <Button onClick={() => openReceiveDlg(o)} variant="success" className="text-xs py-1 px-2">استلام 📥</Button>
                  )}
                  {can('orders', 'delete') && (
                    <Button onClick={() => { setDB(d => ({ ...d, orders: d.orders.filter(x => x.OrderID !== o.OrderID) })); }} variant="danger" className="text-xs py-1 px-2">🗑</Button>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Confirm Order Dialog */}
      <Modal open={showOrderDlg} onClose={() => setShowOrderDlg(false)} title="تأكيد الطلبية"
        footer={<div className="flex gap-2"><Button onClick={confirmOrder} className="flex-1">✅ تأكيد → انتظار الاستلام</Button></div>}>
        <div className="space-y-3">
          <Select label="الصنف" value={ordItemId} onChange={setOrdItemId}
            options={db.items.map(i => ({ value: i.ID, label: i.Name }))} />
          <Select label="اللون" value={ordColorId} onChange={setOrdColorId}
            options={db.colors.map(c => ({ value: c.ID, label: c.Name }))} />
          <Input label="الكمية المطلوبة" value={ordQty} onChange={setOrdQty} type="number" />
          <Input label="ملاحظة" value={ordNote} onChange={setOrdNote} />
        </div>
      </Modal>

      {/* Receive Dialog */}
      <Modal open={showReceiveDlg} onClose={() => setShowReceiveDlg(false)} title="استلام الطلبية"
        footer={<div className="flex gap-2"><Button onClick={confirmReceive} variant="success" className="flex-1">📥 تأكيد الاستلام → تحديث المخزون</Button></div>}>
        <div className="space-y-3">
          <div className="app-surface-2 rounded-lg p-3 text-sm app-text">
            <p className="font-bold">{db.items.find(i => i.ID === selOrder?.ItemID)?.Name}</p>
            <p className="app-text-dim text-xs">{db.colors.find(c => c.ID === selOrder?.ColorID)?.Name}</p>
          </div>
          <Input label="الكمية المستلمة" value={recQty} onChange={setRecQty} type="number" />
          <Input label="رقم الحوض" value={recPool} onChange={setRecPool} placeholder="P001" />
          <Input label="ملاحظة" value={recNote} onChange={setRecNote} />
        </div>
      </Modal>

      {/* Add Order Dialog */}
      <Modal open={showAddDlg} onClose={() => setShowAddDlg(false)} title="إضافة طلبية جديدة"
        footer={<div className="flex gap-2"><Button onClick={addOrder} className="flex-1">إضافة</Button></div>}>
        <div className="space-y-3">
          <Select label="الصنف" value={addItemId} onChange={setAddItemId}
            options={db.items.map(i => ({ value: i.ID, label: i.Name }))} />
          <Select label="اللون (اختياري)" value={addColorId} onChange={setAddColorId}
            options={db.colors.map(c => ({ value: c.ID, label: c.Name }))} />
          <Input label="الكمية" value={addQty} onChange={setAddQty} type="number" placeholder={db.settings.defaultOrderQty.toString()} />
          <Input label="ملاحظة" value={addNote} onChange={setAddNote} />
        </div>
      </Modal>

      {toast && <Toast message={toast} onClose={() => setToast('')} />}
    </div>
  );
}
