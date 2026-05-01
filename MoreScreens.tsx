import { useState, useRef } from 'react';
import { useStore } from '../store';
import { useNav } from '../Navigation';
import { Header, Card, Button, Modal, Input, Select, EmptyState, Badge, Toast } from '../UI';
import { uid, nowIso } from '../db';
import type { User, UserType, ScreenKey, ActionKey } from '../types';
import * as XLSX from 'xlsx';

// ─── PRICES ─────────────────────────────────────────────────────────────────
export function PricesScreen() {
  const { db, setDB, can, currentBranchId, logActivity } = useStore();
  const nav = useNav();
  const branchId = currentBranchId();
  const [toast, setToast] = useState('');
  const [editId, setEditId] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [newItem, setNewItem] = useState('');
  const [newPrice, setNewPrice] = useState('');

  const prices = db.prices.filter(p => !branchId || p.BranchID === branchId);

  const handleShare = () => {
    const text = prices.map(p => {
      const item = db.items.find(i => i.ID === p.ItemID)?.Name || '';
      return `${item}: ${p.SellPrice} جنيه (${p.LastUpdate.split('T')[0]})`;
    }).join('\n');
    if (navigator.share) navigator.share({ title: 'قائمة الأسعار', text });
    else navigator.clipboard?.writeText(text);
  };

  const handlePrint = () => {
    const w = window.open('', '_blank');
    if (!w) return;
    const rows = prices.map(p => {
      const item = db.items.find(i => i.ID === p.ItemID)?.Name || '';
      return `<tr><td>${item}</td><td>${p.SellPrice}</td><td>${p.LastUpdate.split('T')[0]}</td></tr>`;
    }).join('');
    w.document.write(`<html dir="rtl"><head><style>body{font-family:Arial}table{width:100%;border-collapse:collapse}td,th{border:1px solid #ccc;padding:6px}</style></head><body><h2>قائمة الأسعار</h2><table><thead><tr><th>الصنف</th><th>السعر</th><th>آخر تحديث</th></tr></thead><tbody>${rows}</tbody></table></body></html>`);
    w.document.close(); w.print();
  };

  const saveEdit = (id: string) => {
    setDB(d => ({ ...d, prices: d.prices.map(p => p.PriceID === id ? { ...p, SellPrice: +editPrice, LastUpdate: nowIso() } : p) }));
    logActivity('تعديل سعر', id);
    setEditId(''); setToast('✅ تم تحديث السعر');
  };

  const addPrice = () => {
    if (!newItem || !newPrice) { setToast('يرجى تعبئة الحقول'); return; }
    setDB(d => ({ ...d, prices: [{ PriceID: uid('PR'), ItemID: newItem, SellPrice: +newPrice, LastUpdate: nowIso(), BranchID: branchId || 'B1' }, ...d.prices] }));
    setShowAdd(false); setNewItem(''); setNewPrice(''); setToast('✅ تمت الإضافة');
  };

  return (
    <div className="flex flex-col h-full app-bg" dir="rtl">
      <Header title="إدارة الأسعار" onBack={() => nav.pop()}
        right={<div className="flex gap-2"><button onClick={handleShare} className="text-white/90 text-lg">📤</button><button onClick={handlePrint} className="text-white/90 text-lg">🖨️</button></div>}
      />
      <div className="px-3 pt-3 shrink-0">
        {can('prices','add') && <Button onClick={() => setShowAdd(true)} className="w-full mb-2">+ إضافة سعر</Button>}
      </div>
      <div className="flex-1 scroll-y px-3 pb-4 space-y-2">
        {prices.length === 0 && <EmptyState icon="💰" text="لا توجد أسعار" />}
        {prices.map(p => {
          const item = db.items.find(i => i.ID === p.ItemID);
          return (
            <Card key={p.PriceID}>
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-semibold app-text">{item?.Name || '—'}</div>
                  <div className="text-xs app-text-dim">{p.LastUpdate.split('T')[0]}</div>
                </div>
                <div className="flex items-center gap-2">
                  {editId === p.PriceID ? (
                    <div className="flex gap-1 items-center">
                      <input value={editPrice} onChange={e => setEditPrice(e.target.value)} type="number"
                        className="w-20 app-surface-2 app-text rounded px-2 py-1 text-sm border app-border" />
                      <button onClick={() => saveEdit(p.PriceID)} className="bg-emerald-600 text-white px-2 py-1 rounded text-xs">✓</button>
                      <button onClick={() => setEditId('')} className="app-surface-2 app-text px-2 py-1 rounded text-xs">✕</button>
                    </div>
                  ) : (
                    <>
                      <span className="text-lg font-bold text-amber-400">{p.SellPrice} جنيه</span>
                      {can('prices','edit') && <button onClick={() => { setEditId(p.PriceID); setEditPrice(p.SellPrice.toString()); }} className="text-blue-400 text-sm">✏️</button>}
                      {can('prices','delete') && <button onClick={() => { setDB(d => ({ ...d, prices: d.prices.filter(x => x.PriceID !== p.PriceID) })); }} className="text-red-400 text-sm">🗑</button>}
                    </>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>
      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="إضافة سعر جديد"
        footer={<Button onClick={addPrice} className="w-full">إضافة</Button>}>
        <div className="space-y-3">
          <Select label="الصنف" value={newItem} onChange={setNewItem} options={db.items.map(i => ({ value: i.ID, label: i.Name }))} />
          <Input label="السعر" value={newPrice} onChange={setNewPrice} type="number" />
        </div>
      </Modal>
      {toast && <Toast message={toast} onClose={() => setToast('')} />}
    </div>
  );
}

// ─── MOVEMENTS ───────────────────────────────────────────────────────────────
export function MovementsScreen() {
  const { db, currentBranchId } = useStore();
  const nav = useNav();
  const branchId = currentBranchId();
  const [filter, setFilter] = useState('');

  const movs = db.movements.filter(m => {
    const matchBranch = !branchId || m.BranchID === branchId;
    const item = db.items.find(i => i.ID === m.ItemID);
    const matchFilter = !filter || m.Type === filter || item?.Name.includes(filter);
    return matchBranch && matchFilter;
  });

  const typeLabel: Record<string,string> = { in: '⬇️ وارد', out: '⬆️ صادر', return: '↩️ مرتجع', transfer: '🔄 تحويل', edit: '✏️ تعديل' };
  const typeColor: Record<string,string> = { in: 'green', out: 'red', return: 'yellow', transfer: 'blue', edit: 'gray' };

  const handleShare = () => {
    const text = movs.map(m => {
      const item = db.items.find(i => i.ID === m.ItemID)?.Name || '';
      return `${typeLabel[m.Type]} | ${item} | ${m.Qty} وحدة | ${m.Date.split('T')[0]}`;
    }).join('\n');
    if (navigator.share) navigator.share({ title: 'سجل الحركات', text });
    else navigator.clipboard?.writeText(text);
  };

  const handlePrint = () => {
    const w = window.open('', '_blank');
    if (!w) return;
    const rows = movs.map(m => {
      const item = db.items.find(i => i.ID === m.ItemID)?.Name || '';
      const color = db.colors.find(c => c.ID === m.ColorID)?.Name || '';
      return `<tr><td>${typeLabel[m.Type]}</td><td>${item}</td><td>${color}</td><td>${m.PoolNo}</td><td>${m.Qty}</td><td>${m.Date.split('T')[0]}</td></tr>`;
    }).join('');
    w.document.write(`<html dir="rtl"><head><style>body{font-family:Arial}table{width:100%;border-collapse:collapse}td,th{border:1px solid #ccc;padding:4px;font-size:12px}</style></head><body><h2>سجل الحركات</h2><table><thead><tr><th>النوع</th><th>الصنف</th><th>اللون</th><th>الحوض</th><th>الكمية</th><th>التاريخ</th></tr></thead><tbody>${rows}</tbody></table></body></html>`);
    w.document.close(); w.print();
  };

  return (
    <div className="flex flex-col h-full app-bg" dir="rtl">
      <Header title="سجل الحركات" onBack={() => nav.pop()}
        right={<div className="flex gap-2"><button onClick={handleShare} className="text-white/90 text-lg">📤</button><button onClick={handlePrint} className="text-white/90 text-lg">🖨️</button></div>}
      />
      <div className="px-3 pt-3 pb-2 shrink-0">
        <select value={filter} onChange={e => setFilter(e.target.value)} className="w-full app-surface-2 app-text rounded-lg px-3 py-2 text-sm border app-border outline-none">
          <option value="">كل الحركات</option>
          <option value="in">وارد</option>
          <option value="out">صادر</option>
          <option value="return">مرتجع</option>
          <option value="transfer">تحويل</option>
          <option value="edit">تعديل</option>
        </select>
      </div>
      <div className="flex-1 scroll-y px-3 pb-4 space-y-2">
        {movs.length === 0 && <EmptyState icon="📑" text="لا توجد حركات" />}
        {movs.map(m => {
          const item = db.items.find(i => i.ID === m.ItemID);
          const color = db.colors.find(c => c.ID === m.ColorID);
          return (
            <Card key={m.MoveID}>
              <div className="flex justify-between items-start">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Badge color={typeColor[m.Type] as any}>{typeLabel[m.Type]}</Badge>
                    <span className="font-semibold text-sm app-text">{item?.Name}</span>
                  </div>
                  <div className="text-xs app-text-dim">🎨 {color?.Name} | 🏊 {m.PoolNo} | 📦 {m.Qty} وحدة</div>
                  {m.Note && <p className="text-[11px] app-text-dim mt-1">📝 {m.Note}</p>}
                </div>
                <div className="text-[10px] app-text-dim shrink-0">{m.Date.split('T')[0]}</div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

// ─── DATA MANAGEMENT ──────────────────────────────────────────────────────────
export function DataScreen() {
  const { db, setDB, can, currentBranchId, logActivity } = useStore();
  const nav = useNav();
  const branchId = currentBranchId();
  const [tab, setTab] = useState<'items'|'colors'|'units'|'sources'>('items');
  const [newName, setNewName] = useState('');
  const [editId, setEditId] = useState('');
  const [editName, setEditName] = useState('');
  const [toast, setToast] = useState('');

  const tableMap = { items: db.items, colors: db.colors, units: db.units, sources: db.sources };
  const labelMap = { items: 'الأصناف', colors: 'الألوان', units: 'الوحدات', sources: 'الجهات' };
  const list = (tableMap[tab] as any[]).filter(i => !branchId || i.BranchID === branchId);

  const add = () => {
    if (!newName.trim()) return;
    const id = uid(tab[0].toUpperCase());
    const item = { ID: id, Name: newName, BranchID: branchId || 'B1' };
    setDB(d => ({ ...d, [tab]: [item, ...(d[tab] as any[])] }));
    logActivity(`إضافة ${labelMap[tab]}`, newName);
    setNewName(''); setToast('✅ تمت الإضافة');
  };

  const saveEdit = (id: string) => {
    setDB(d => ({ ...d, [tab]: (d[tab] as any[]).map((x: any) => x.ID === id ? { ...x, Name: editName } : x) }));
    logActivity(`تعديل ${labelMap[tab]}`, editName);
    setEditId(''); setToast('✅ تم التعديل');
  };

  const del = (id: string) => {
    if (!confirm('هل تريد الحذف؟')) return;
    setDB(d => ({ ...d, [tab]: (d[tab] as any[]).filter((x: any) => x.ID !== id) }));
    setToast('🗑️ تم الحذف');
  };

  return (
    <div className="flex flex-col h-full app-bg" dir="rtl">
      <Header title="إدارة البيانات" onBack={() => nav.pop()} />
      <div className="flex gap-1 px-3 pt-3 shrink-0 overflow-x-auto pb-1">
        {(Object.keys(labelMap) as (keyof typeof labelMap)[]).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold ${tab === t ? 'app-primary text-white' : 'app-surface-2 app-text-dim'}`}>
            {labelMap[t]}
          </button>
        ))}
      </div>
      <div className="px-3 pt-3 shrink-0">
        {can('data','add') && (
          <div className="flex gap-2">
            <input value={newName} onChange={e => setNewName(e.target.value)} placeholder={`إضافة ${labelMap[tab]}...`}
              className="flex-1 app-surface-2 app-text rounded-lg px-3 py-2 text-sm border app-border outline-none"
              onKeyDown={e => e.key === 'Enter' && add()} />
            <button onClick={add} className="app-primary px-3 rounded-lg font-bold text-sm">+</button>
          </div>
        )}
      </div>
      <div className="flex-1 scroll-y px-3 pt-3 pb-4 space-y-2">
        {list.length === 0 && <EmptyState icon="🗂️" text="لا يوجد بيانات" />}
        {list.map((item: any) => (
          <Card key={item.ID}>
            <div className="flex items-center justify-between">
              {editId === item.ID ? (
                <div className="flex gap-2 flex-1">
                  <input value={editName} onChange={e => setEditName(e.target.value)} className="flex-1 app-surface-2 app-text rounded px-2 py-1 text-sm border app-border" />
                  <button onClick={() => saveEdit(item.ID)} className="bg-emerald-600 text-white px-2 rounded text-xs">✓</button>
                  <button onClick={() => setEditId('')} className="app-surface-2 app-text px-2 rounded text-xs">✕</button>
                </div>
              ) : (
                <>
                  <span className="app-text text-sm font-medium">{item.Name}</span>
                  <div className="flex gap-2">
                    {can('data','edit') && <button onClick={() => { setEditId(item.ID); setEditName(item.Name); }} className="text-blue-400 text-sm">✏️</button>}
                    {can('data','delete') && <button onClick={() => del(item.ID)} className="text-red-400 text-sm">🗑</button>}
                  </div>
                </>
              )}
            </div>
          </Card>
        ))}
      </div>
      {toast && <Toast message={toast} onClose={() => setToast('')} />}
    </div>
  );
}

// ─── USERS ────────────────────────────────────────────────────────────────────
const ALL_SCREENS: ScreenKey[] = ['stock','orders','reports','customers','prices','movements','data','users','branches','activity','sync','settings'];
const ALL_ACTIONS: ActionKey[] = ['add','edit','delete','export','import','reset'];

export function UsersScreen() {
  const { db, setDB, can, currentUser, currentBranchId, logActivity } = useStore();
  const nav = useNav();
  const branchId = currentBranchId();
  const [showAdd, setShowAdd] = useState(false);
  const [editUser, setEditUser] = useState<User | null>(null);
  const [toast, setToast] = useState('');
  const [form, setForm] = useState<Partial<User & { Password: string }>>({});

  const users = db.users.filter(u => {
    if (currentUser?.UserType === 'admin') return true;
    return u.BranchID === branchId;
  });

  const resetForm = () => setForm({ Permissions: { screens: [], actions: [], canHost: false }, UserType: 'branch_user', BranchID: branchId || '' });

  const openAdd = () => { resetForm(); setShowAdd(true); };

  const openEdit = (u: User) => {
    setEditUser(u);
    setForm({ ...u });
    setShowAdd(true);
  };

  const saveUser = () => {
    if (!form.Username || !form.DisplayName) { setToast('يرجى تعبئة الحقول المطلوبة'); return; }
    if (editUser) {
      setDB(d => ({ ...d, users: d.users.map(u => u.UserID === editUser.UserID ? { ...u, ...form, Permissions: form.Permissions || u.Permissions } as User : u) }));
      logActivity('تعديل مستخدم', form.Username || '');
      setToast('✅ تم التعديل');
    } else {
      const newUser: User = {
        UserID: uid('U'), Username: form.Username || '', Password: form.Password || '1234',
        DisplayName: form.DisplayName || '', UserType: (form.UserType || 'branch_user') as UserType,
        BranchID: form.BranchID || branchId || null,
        Permissions: form.Permissions || { screens: [], actions: [], canHost: false },
        LastLogin: null, CreatedBy: currentUser?.UserID || null,
      };
      setDB(d => ({ ...d, users: [...d.users, newUser] }));
      logActivity('إضافة مستخدم', newUser.Username);
      setToast('✅ تم الإضافة');
    }
    setShowAdd(false); setEditUser(null);
  };

  const toggleScreen = (s: ScreenKey) => {
    const screens = form.Permissions?.screens || [];
    const newScreens = screens.includes(s) ? screens.filter(x => x !== s) : [...screens, s];
    setForm(f => ({ ...f, Permissions: { ...f.Permissions!, screens: newScreens } }));
  };

  const toggleAction = (a: ActionKey) => {
    const actions = form.Permissions?.actions || [];
    const newActions = actions.includes(a) ? actions.filter(x => x !== a) : [...actions, a];
    setForm(f => ({ ...f, Permissions: { ...f.Permissions!, actions: newActions } }));
  };

  return (
    <div className="flex flex-col h-full app-bg" dir="rtl">
      <Header title="إدارة المستخدمين" onBack={() => nav.pop()}
        right={can('users','add') && <button onClick={openAdd} className="text-white/90 text-xl">➕</button>}
      />
      <div className="flex-1 scroll-y px-3 pt-3 pb-4 space-y-2">
        {users.length === 0 && <EmptyState icon="🔐" text="لا يوجد مستخدمين" />}
        {users.map(u => (
          <Card key={u.UserID}>
            <div className="flex justify-between items-start">
              <div>
                <div className="font-semibold app-text">{u.DisplayName}</div>
                <div className="text-xs app-text-dim">@{u.Username} | {u.UserType === 'admin' ? '⭐ مدير عام' : u.UserType === 'branch_manager' ? '🏢 مدير' : u.UserType === 'branch_sales' ? '🛒 بائع' : '👤 مستخدم'}</div>
                {u.BranchID && <div className="text-[10px] app-text-dim">🏢 {db.branches.find(b => b.BranchID === u.BranchID)?.BranchName}</div>}
                <div className="flex gap-1 mt-1 flex-wrap">
                  {u.Permissions.screens.slice(0,4).map(s => <Badge key={s} color="blue">{s}</Badge>)}
                  {u.Permissions.screens.length > 4 && <Badge color="gray">+{u.Permissions.screens.length - 4}</Badge>}
                </div>
              </div>
              <div className="flex gap-1 shrink-0">
                {can('users','edit') && <button onClick={() => openEdit(u)} className="text-blue-400 text-sm">✏️</button>}
                {can('users','delete') && u.UserID !== currentUser?.UserID && <button onClick={() => { setDB(d => ({ ...d, users: d.users.filter(x => x.UserID !== u.UserID) })); setToast('🗑️ تم الحذف'); }} className="text-red-400 text-sm">🗑</button>}
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Modal open={showAdd} onClose={() => { setShowAdd(false); setEditUser(null); }} title={editUser ? 'تعديل مستخدم' : 'إضافة مستخدم'}
        footer={<Button onClick={saveUser} className="w-full">💾 حفظ</Button>}>
        <div className="space-y-3">
          <Input label="الاسم الظاهر *" value={form.DisplayName||''} onChange={v => setForm(f=>({...f,DisplayName:v}))} />
          <Input label="اسم المستخدم *" value={form.Username||''} onChange={v => setForm(f=>({...f,Username:v}))} dir="ltr" />
          <Input label="كلمة المرور" value={form.Password||''} onChange={v => setForm(f=>({...f,Password:v}))} type="password" />
          <Select label="النوع" value={form.UserType||''} onChange={v => setForm(f=>({...f,UserType:v as UserType}))}
            options={[{value:'admin',label:'⭐ مدير عام'},{value:'branch_manager',label:'🏢 مدير فرع'},{value:'branch_sales',label:'🛒 بائع'},{value:'branch_user',label:'👤 مستخدم'}]} />
          <Select label="الفرع" value={form.BranchID||''} onChange={v => setForm(f=>({...f,BranchID:v}))}
            options={db.branches.map(b => ({value:b.BranchID,label:b.BranchName}))} />
          
          <div>
            <label className="text-xs app-text-dim font-semibold block mb-2">الشاشات المسموحة</label>
            <div className="flex flex-wrap gap-1">
              {ALL_SCREENS.map(s => (
                <button key={s} onClick={() => toggleScreen(s)}
                  className={`text-xs px-2 py-1 rounded-full ${form.Permissions?.screens.includes(s) ? 'app-primary' : 'app-surface-2 app-text-dim border app-border'}`}>
                  {s}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-xs app-text-dim font-semibold block mb-2">الصلاحيات</label>
            <div className="flex flex-wrap gap-1">
              {ALL_ACTIONS.map(a => (
                <button key={a} onClick={() => toggleAction(a)}
                  className={`text-xs px-2 py-1 rounded-full ${form.Permissions?.actions.includes(a) ? 'bg-amber-500 text-white' : 'app-surface-2 app-text-dim border app-border'}`}>
                  {a === 'add' ? '➕ إضافة' : a === 'edit' ? '✏️ تعديل' : a === 'delete' ? '🗑 حذف' : a === 'export' ? '📤 تصدير' : a === 'import' ? '📥 استيراد' : '🔄 إعادة تعيين'}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input type="checkbox" checked={!!form.Permissions?.canHost} onChange={e => setForm(f=>({...f,Permissions:{...f.Permissions!,canHost:e.target.checked}}))} id="canHost" />
            <label htmlFor="canHost" className="text-sm app-text">🌐 صلاحية القيادة (Host)</label>
          </div>
        </div>
      </Modal>

      {toast && <Toast message={toast} onClose={() => setToast('')} />}
    </div>
  );
}

// ─── BRANCHES ─────────────────────────────────────────────────────────────────
export function BranchesScreen() {
  const { db, setDB, can, logActivity } = useStore();
  const nav = useNav();
  const [showAdd, setShowAdd] = useState(false);
  const [toast, setToast] = useState('');
  const [form, setForm] = useState({ BranchName: '', BranchCode: '', ManagerName: '', Location: '' });

  const saveBranch = () => {
    if (!form.BranchName) { setToast('اسم الفرع مطلوب'); return; }
    setDB(d => ({ ...d, branches: [...d.branches, { BranchID: uid('BR'), ...form, CreatedDate: nowIso().split('T')[0] }] }));
    logActivity('إضافة فرع', form.BranchName);
    setShowAdd(false);
    setForm({ BranchName: '', BranchCode: '', ManagerName: '', Location: '' });
    setToast('✅ تمت الإضافة');
  };

  return (
    <div className="flex flex-col h-full app-bg" dir="rtl">
      <Header title="إدارة الفروع" onBack={() => nav.pop()}
        right={can('branches','add') && <button onClick={() => setShowAdd(true)} className="text-white/90 text-xl">➕</button>}
      />
      <div className="flex-1 scroll-y px-3 pt-3 pb-4 space-y-2">
        {db.branches.length === 0 && <EmptyState icon="🏢" text="لا توجد فروع" />}
        {db.branches.map(b => {
          const userCount = db.users.filter(u => u.BranchID === b.BranchID).length;
          const stockCount = db.stock.filter(s => s.BranchID === b.BranchID).length;
          return (
            <Card key={b.BranchID}>
              <div className="flex justify-between items-start">
                <div>
                  <div className="font-bold app-text">{b.BranchName}</div>
                  <div className="text-xs app-text-dim">{b.BranchCode} | {b.ManagerName}</div>
                  <div className="text-xs app-text-dim">{b.Location}</div>
                  <div className="flex gap-2 mt-1">
                    <Badge color="blue">👥 {userCount} مستخدم</Badge>
                    <Badge color="green">📦 {stockCount} صنف</Badge>
                  </div>
                </div>
                {can('branches','delete') && (
                  <button onClick={() => { setDB(d => ({ ...d, branches: d.branches.filter(x => x.BranchID !== b.BranchID) })); setToast('🗑️ تم الحذف'); }} className="text-red-400 text-sm">🗑</button>
                )}
              </div>
            </Card>
          );
        })}
      </div>
      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="إضافة فرع جديد"
        footer={<Button onClick={saveBranch} className="w-full">💾 حفظ</Button>}>
        <div className="space-y-3">
          <Input label="اسم الفرع *" value={form.BranchName} onChange={v => setForm(f=>({...f,BranchName:v}))} />
          <Input label="كود الفرع" value={form.BranchCode} onChange={v => setForm(f=>({...f,BranchCode:v}))} />
          <Input label="مدير الفرع" value={form.ManagerName} onChange={v => setForm(f=>({...f,ManagerName:v}))} />
          <Input label="الموقع" value={form.Location} onChange={v => setForm(f=>({...f,Location:v}))} />
        </div>
      </Modal>
      {toast && <Toast message={toast} onClose={() => setToast('')} />}
    </div>
  );
}

// ─── ACTIVITY ─────────────────────────────────────────────────────────────────
export function ActivityScreen() {
  const { db, currentBranchId } = useStore();
  const nav = useNav();
  const branchId = currentBranchId();
  const [search, setSearch] = useState('');

  const logs = db.activities.filter(a => {
    const matchBranch = !branchId || a.BranchID === branchId;
    const matchSearch = !search || a.UserName.includes(search) || a.Action.includes(search) || a.Details.includes(search);
    return matchBranch && matchSearch;
  });

  const handleShare = () => {
    const text = logs.map(l => `${l.Date.split('T')[0]} | ${l.UserName} | ${l.Action} | ${l.Details}`).join('\n');
    if (navigator.share) navigator.share({ title: 'نشاط المستخدمين', text });
    else navigator.clipboard?.writeText(text);
  };

  const handlePrint = () => {
    const w = window.open('', '_blank');
    if (!w) return;
    const rows = logs.map(l => `<tr><td>${l.Date.split('T')[0]}</td><td>${l.UserName}</td><td>${l.Action}</td><td>${l.Details}</td></tr>`).join('');
    w.document.write(`<html dir="rtl"><head><style>body{font-family:Arial}table{width:100%;border-collapse:collapse}td,th{border:1px solid #ccc;padding:4px;font-size:12px}</style></head><body><h2>نشاط المستخدمين</h2><table><thead><tr><th>التاريخ</th><th>المستخدم</th><th>الإجراء</th><th>التفاصيل</th></tr></thead><tbody>${rows}</tbody></table></body></html>`);
    w.document.close(); w.print();
  };

  return (
    <div className="flex flex-col h-full app-bg" dir="rtl">
      <Header title="نشاط المستخدمين" onBack={() => nav.pop()}
        right={<div className="flex gap-2"><button onClick={handleShare} className="text-white/90 text-lg">📤</button><button onClick={handlePrint} className="text-white/90 text-lg">🖨️</button></div>}
      />
      <div className="px-3 pt-3 pb-2 shrink-0">
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="🔍 بحث..."
          className="w-full app-surface-2 app-text rounded-lg px-3 py-2 text-sm border app-border outline-none" />
      </div>
      <div className="flex-1 scroll-y px-3 pb-4 space-y-2">
        {logs.length === 0 && <EmptyState icon="👁️" text="لا يوجد نشاط" />}
        {logs.map(l => (
          <Card key={l.ID}>
            <div className="flex justify-between items-start">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm app-text">{l.UserName}</span>
                  <Badge color={l.Action === 'دخول' ? 'green' : l.Action === 'خروج' ? 'red' : 'blue'}>{l.Action}</Badge>
                </div>
                {l.Details && <p className="text-xs app-text-dim mt-0.5">{l.Details}</p>}
              </div>
              <div className="text-[10px] app-text-dim shrink-0">{l.Date.split('T')[0]}</div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

// ─── SYNC ─────────────────────────────────────────────────────────────────────
export function SyncScreen() {
  const { db, isHosting, peerID, connectedPeers, latency, startHosting, stopHosting, joinHost, disconnect, syncProgress, canHost, setDB, smartMergeImport, can, resetAllData } = useStore();
  const nav = useNav();
  const [hostInput, setHostInput] = useState('');
  const [toast, setToast] = useState('');
  const [importing, setImporting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const pendingCount = db.stock.filter(s => s.SyncStatus === 'pending').length;

  const copyId = () => {
    navigator.clipboard?.writeText(peerID);
    setToast('✅ تم نسخ الـ ID');
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    const ext = file.name.split('.').pop()?.toLowerCase();
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        if (ext === 'json') {
          const imported = JSON.parse(ev.target?.result as string);
          smartMergeImport(imported);
          setToast('✅ تم استيراد JSON بنجاح');
        } else if (ext === 'xlsx' || ext === 'xls') {
          const wb = XLSX.read(ev.target?.result, { type: 'binary' });
          const newTables: any = {};
          wb.SheetNames.forEach(name => { newTables[name] = XLSX.utils.sheet_to_json(wb.Sheets[name]); });
          const { users: _u, ...safe } = newTables;
          smartMergeImport(safe);
          setToast('✅ تم استيراد Excel بنجاح');
        }
      } catch { setToast('❌ خطأ في قراءة الملف'); }
      setImporting(false);
    };
    if (ext === 'json') reader.readAsText(file);
    else reader.readAsBinaryString(file);
  };

  const exportJSON = () => {
    const { users: _u, ...safe } = db;
    const blob = new Blob([JSON.stringify(safe, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `Backup_${new Date().toISOString().split('T')[0]}.json`; a.click();
  };

  const exportExcel = () => {
    const wb = XLSX.utils.book_new();
    const { users: _u, ...safe } = db;
    Object.entries(safe).forEach(([k, v]) => {
      if (Array.isArray(v)) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(v), k);
    });
    XLSX.writeFile(wb, `Full_Backup_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const exportPrint = () => {
    const w = window.open('', '_blank');
    if (!w) return;
    const rows = db.stock.map(s => {
      const item = db.items.find(i => i.ID === s.ItemID)?.Name || '';
      const color = db.colors.find(c => c.ID === s.ColorID)?.Name || '';
      const branch = db.branches.find(b => b.BranchID === s.BranchID)?.BranchName || '';
      return `<tr><td>${item}</td><td>${color}</td><td>${s.PoolNo}</td><td>${s.Currentqty}</td><td>${branch}</td></tr>`;
    }).join('');
    w.document.write(`<html dir="rtl"><head><style>body{font-family:Arial}table{width:100%;border-collapse:collapse}td,th{border:1px solid #ccc;padding:4px;font-size:12px}</style></head><body><h2>تقرير المخزون الشامل</h2><table><thead><tr><th>الصنف</th><th>اللون</th><th>الحوض</th><th>الكمية</th><th>الفرع</th></tr></thead><tbody>${rows}</tbody></table></body></html>`);
    w.document.close(); w.print();
  };

  const handleReset = () => {
    if (!can('settings','reset')) { setToast('❌ لا تملك صلاحية إعادة التعيين'); return; }
    if (!confirm('⚠️ سيتم حذف جميع البيانات! هل أنت متأكد؟')) return;
    if (!confirm('تأكيد أخير: هذا الإجراء لا يمكن التراجع عنه!')) return;
    resetAllData();
  };

  return (
    <div className="flex flex-col h-full app-bg" dir="rtl">
      <Header title="المزامنة والنسخ الاحتياطي" onBack={() => nav.pop()} />
      <div className="flex-1 scroll-y px-3 pt-3 pb-4 space-y-3">

        {/* Sync Status */}
        <Card>
          <div className="flex items-center gap-3 mb-3">
            <div className={`w-3 h-3 rounded-full ${isHosting ? 'bg-green-400 shadow-lg shadow-green-400/50' : connectedPeers.length > 0 ? 'bg-blue-400' : 'bg-gray-400'}`} />
            <span className="font-bold app-text text-sm">
              {isHosting ? `🟢 قائد نشط (${connectedPeers.length} متصل)` : connectedPeers.length > 0 ? '🔵 متصل بشبكة' : '⚫ غير متصل'}
            </span>
            {latency > 0 && <span className="text-xs app-text-dim mr-auto">⚡ {latency}ms</span>}
          </div>
          {syncProgress > 0 && (
            <div className="mb-3">
              <div className="h-2 app-surface-2 rounded-full overflow-hidden">
                <div className="h-full bg-blue-500 transition-all rounded-full" style={{ width: `${syncProgress}%` }} />
              </div>
              <p className="text-xs app-text-dim mt-1">جاري المزامنة...</p>
            </div>
          )}
          <div className="flex gap-2 flex-wrap text-xs app-text-dim">
            <span>📦 {db.stock.length} سجل</span>
            <span>⏳ {pendingCount} معلق</span>
            {connectedPeers.length > 0 && <span>🔗 {connectedPeers.length} جهاز</span>}
          </div>
        </Card>

        {/* Hosting */}
        {canHost() && (
          <Card>
            <div className="font-bold app-text text-sm mb-2">🖥️ وضع القائد (Host)</div>
            {isHosting ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="flex-1 app-surface-2 rounded px-2 py-1.5 text-xs app-text font-mono break-all">{peerID}</div>
                  <button onClick={copyId} className="app-primary px-2 py-1.5 rounded text-xs">نسخ</button>
                </div>
                <p className="text-xs app-text-dim">📋 شارك هذا الـ ID مع الأجهزة الأخرى للاتصال</p>
                {connectedPeers.length > 0 && (
                  <div className="mt-2">
                    <div className="text-xs app-text-dim mb-1">الأجهزة المتصلة:</div>
                    {connectedPeers.map(p => <div key={p} className="text-[10px] text-emerald-400 font-mono">● {p.slice(0,20)}...</div>)}
                  </div>
                )}
                <Button onClick={stopHosting} variant="danger" className="w-full">⏹ إيقاف القيادة</Button>
              </div>
            ) : (
              <Button onClick={startHosting} className="w-full">▶️ بدء القيادة</Button>
            )}
          </Card>
        )}

        {/* Join */}
        <Card>
          <div className="font-bold app-text text-sm mb-2">🔗 الانضمام لشبكة</div>
          <div className="flex gap-2 mb-2">
            <input value={hostInput} onChange={e => setHostInput(e.target.value)} placeholder="أدخل ID القائد..."
              className="flex-1 app-surface-2 app-text rounded-lg px-3 py-2 text-xs border app-border outline-none font-mono" dir="ltr" />
            <button onClick={() => hostInput && joinHost(hostInput)} className="app-primary px-3 rounded-lg text-xs font-bold">اتصال</button>
          </div>
          {connectedPeers.length > 0 && (
            <Button onClick={disconnect} variant="danger" className="w-full text-xs">قطع الاتصال</Button>
          )}
        </Card>

        {/* Export */}
        {can('sync','export') && (
          <Card>
            <div className="font-bold app-text text-sm mb-2">📤 تصدير البيانات</div>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={exportExcel} className="bg-green-700 text-white px-3 py-2 rounded-lg text-xs font-bold">📊 Excel</button>
              <button onClick={exportJSON} className="bg-blue-700 text-white px-3 py-2 rounded-lg text-xs font-bold">📄 JSON</button>
              <button onClick={exportPrint} className="bg-red-700 text-white px-3 py-2 rounded-lg text-xs font-bold col-span-2">🖨️ طباعة PDF</button>
            </div>
          </Card>
        )}

        {/* Import */}
        {can('sync','import') && (
          <Card>
            <div className="font-bold app-text text-sm mb-2">📥 استيراد البيانات</div>
            <label className="block text-center p-4 border-2 border-dashed app-border rounded-xl cursor-pointer hover:border-blue-500 transition">
              <div className="text-2xl mb-1">{importing ? '⏳' : '📁'}</div>
              <span className="text-xs app-text-dim">{importing ? 'جاري الاستيراد...' : 'اسحب ملف هنا أو اضغط (Excel/JSON)'}</span>
              <input type="file" className="hidden" ref={fileRef} onChange={handleImport} accept=".xlsx,.xls,.json" />
            </label>
            <div className="flex gap-2 mt-2">
              <button onClick={() => {
                setDB(d => ({...d, stock: d.stock.map(s => ({...s, SyncStatus:'synced'}))}));
                setToast('✅ تم تعيين الكل كمتزامن');
              }} className="flex-1 app-surface-2 app-text-dim border app-border rounded-lg py-2 text-xs">دمج مع الحالية</button>
              <button onClick={() => {
                if (!confirm('سيتم استبدال المخزون الحالي!')) return;
                fileRef.current?.click();
              }} className="flex-1 bg-red-900/30 text-red-400 border border-red-500/30 rounded-lg py-2 text-xs">استبدال كامل</button>
            </div>
          </Card>
        )}

        {/* Reset */}
        {can('settings','reset') && (
          <Card>
            <div className="font-bold text-red-400 text-sm mb-2">⚠️ إعادة تعيين البيانات</div>
            <p className="text-xs app-text-dim mb-2">سيتم حذف جميع البيانات واستعادة الإعدادات الافتراضية</p>
            <Button onClick={handleReset} variant="danger" className="w-full">🔄 إعادة تعيين الكل</Button>
          </Card>
        )}

      </div>
      {toast && <Toast message={toast} onClose={() => setToast('')} />}
    </div>
  );
}

// ─── SETTINGS ─────────────────────────────────────────────────────────────────
const THEMES = [
  { key: 'dark', label: '🌑 داكن' }, { key: 'light', label: '☀️ فاتح' }, { key: 'gray', label: '🌫 رمادي' },
  { key: 'navy', label: '🌊 كحلي' }, { key: 'red', label: '🔴 أحمر' }, { key: 'green', label: '🟢 أخضر' },
  { key: 'purple', label: '🟣 بنفسجي' }, { key: 'indigo', label: '💙 انديغو' }, { key: 'blue', label: '🔵 أزرق' },
  { key: 'apple', label: '🍎 تفاحي' },
];

export function SettingsScreen() {
  const { db, setDB } = useStore();
  const nav = useNav();
  const s = db.settings;
  const [toast, setToast] = useState('');

  const update = (key: string, val: any) => {
    setDB(d => ({ ...d, settings: { ...d.settings, [key]: val } }));
  };

  return (
    <div className="flex flex-col h-full app-bg" dir="rtl">
      <Header title="الإعدادات" onBack={() => nav.pop()} />
      <div className="flex-1 scroll-y px-3 pt-3 pb-4 space-y-4">

        <Card>
          <div className="font-bold app-text text-sm mb-3">🎨 الثيم</div>
          <div className="grid grid-cols-3 gap-2">
            {THEMES.map(t => (
              <button key={t.key} onClick={() => update('theme', t.key)}
                className={`py-2 rounded-xl text-xs font-semibold text-center transition ${s.theme === t.key ? 'app-primary shadow-lg scale-105' : 'app-surface-2 app-text-dim border app-border'}`}>
                {t.label}
              </button>
            ))}
          </div>
        </Card>

        <Card>
          <div className="font-bold app-text text-sm mb-3">⚙️ إعدادات النظام</div>
          <div className="space-y-4">
            <div>
              <label className="text-xs app-text-dim font-semibold block mb-1">حد النواقص: {s.lowStockThreshold}</label>
              <input type="range" min="10" max="500" step="10" value={s.lowStockThreshold} onChange={e => update('lowStockThreshold', +e.target.value)} className="w-full" />
            </div>
            <div>
              <label className="text-xs app-text-dim font-semibold block mb-1">كمية الطلبية التلقائية: {s.defaultOrderQty}</label>
              <input type="range" min="10" max="1000" step="10" value={s.defaultOrderQty} onChange={e => update('defaultOrderQty', +e.target.value)} className="w-full" />
            </div>
            <div>
              <label className="text-xs app-text-dim font-semibold block mb-1">حجم الخط: {s.fontSize}px</label>
              <input type="range" min="12" max="20" step="1" value={s.fontSize} onChange={e => update('fontSize', +e.target.value)} className="w-full" />
            </div>
          </div>
        </Card>

        <Card>
          <div className="font-bold app-text text-sm mb-2">ℹ️ معلومات النظام</div>
          <div className="space-y-1 text-xs app-text-dim">
            <div>الإصدار: v2.0.0</div>
            <div>الفروع: {db.branches.length}</div>
            <div>المستخدمين: {db.users.length}</div>
            <div>سجلات المخزون: {db.stock.length}</div>
            <div>الطلبيات: {db.orders.length}</div>
            <div>العملاء: {db.customers.length}</div>
            <div>المطور: ibrahimbekheet 🚀</div>
          </div>
        </Card>

      </div>
      {toast && <Toast message={toast} onClose={() => setToast('')} />}
    </div>
  );
}

// ─── REPORTS ──────────────────────────────────────────────────────────────────
export function ReportsScreen() {
  const { db, currentBranchId } = useStore();
  const nav = useNav();
  const branchId = currentBranchId();
  const [period, setPeriod] = useState<'daily'|'weekly'|'monthly'|'yearly'>('monthly');

  const now = new Date();
  const filtered = (arr: any[], dateKey: string) => arr.filter(x => {
    const d = new Date(x[dateKey]);
    if (period === 'daily') return d.toDateString() === now.toDateString();
    if (period === 'weekly') { const w = new Date(now); w.setDate(w.getDate()-7); return d >= w; }
    if (period === 'monthly') return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    return d.getFullYear() === now.getFullYear();
  });

  const myMovs = filtered(db.movements.filter(m => !branchId || m.BranchID === branchId), 'Date');
  const myOrders = filtered(db.orders.filter(o => !branchId || o.BranchID === branchId), 'CreatedDate');
  const myStock = db.stock.filter(s => !branchId || s.BranchID === branchId);
  const lowItems = myStock.filter(s => s.Currentqty < db.settings.lowStockThreshold);

  const inMovs = myMovs.filter(m => m.Type === 'in');
  const outMovs = myMovs.filter(m => m.Type === 'out');

  const handleShare = () => {
    const text = `تقرير ${period}\nوارد: ${inMovs.length} حركة\nصادر: ${outMovs.length} حركة\nطلبيات: ${myOrders.length}\nنواقص: ${lowItems.length}`;
    if (navigator.share) navigator.share({ title: 'التقارير', text });
    else navigator.clipboard?.writeText(text);
  };

  const handlePrint = () => {
    const w = window.open('', '_blank');
    if (!w) return;
    const rows = lowItems.map(s => {
      const item = db.items.find(i => i.ID === s.ItemID)?.Name || '';
      const color = db.colors.find(c => c.ID === s.ColorID)?.Name || '';
      return `<tr><td>${item}</td><td>${color}</td><td>${s.Currentqty}</td><td>${db.settings.lowStockThreshold}</td></tr>`;
    }).join('');
    w.document.write(`<html dir="rtl"><head><style>body{font-family:Arial;padding:20px}table{width:100%;border-collapse:collapse}td,th{border:1px solid #ccc;padding:6px;font-size:12px}</style></head><body><h2>تقرير النواقص</h2><table><thead><tr><th>الصنف</th><th>اللون</th><th>الكمية</th><th>الحد</th></tr></thead><tbody>${rows}</tbody></table></body></html>`);
    w.document.close(); w.print();
  };

  const periods = [['daily','يومي'],['weekly','أسبوعي'],['monthly','شهري'],['yearly','سنوي']] as [typeof period, string][];

  return (
    <div className="flex flex-col h-full app-bg" dir="rtl">
      <Header title="التقارير" onBack={() => nav.pop()}
        right={<div className="flex gap-2"><button onClick={handleShare} className="text-white/90 text-lg">📤</button><button onClick={handlePrint} className="text-white/90 text-lg">🖨️</button></div>}
      />
      <div className="flex gap-2 px-3 pt-3 shrink-0">
        {periods.map(([p,l]) => (
          <button key={p} onClick={() => setPeriod(p)}
            className={`flex-1 py-1.5 rounded-xl text-xs font-bold ${period === p ? 'app-primary' : 'app-surface-2 app-text-dim'}`}>
            {l}
          </button>
        ))}
      </div>
      <div className="flex-1 scroll-y px-3 pt-3 pb-4 space-y-3">

        <div className="grid grid-cols-2 gap-3">
          {[
            { label: 'وارد', val: inMovs.reduce((a,m)=>a+m.Qty,0), icon: '⬇️', color: 'text-emerald-400' },
            { label: 'صادر', val: outMovs.reduce((a,m)=>a+m.Qty,0), icon: '⬆️', color: 'text-red-400' },
            { label: 'حركات', val: myMovs.length, icon: '📑', color: 'text-blue-400' },
            { label: 'طلبيات', val: myOrders.length, icon: '📋', color: 'text-amber-400' },
          ].map(s => (
            <Card key={s.label}>
              <div className="text-center">
                <div className="text-2xl mb-1">{s.icon}</div>
                <div className={`text-2xl font-bold ${s.color}`}>{s.val}</div>
                <div className="text-xs app-text-dim">{s.label}</div>
              </div>
            </Card>
          ))}
        </div>

        <Card>
          <div className="font-bold app-text text-sm mb-2">📦 ملخص المخزون</div>
          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div><div className="text-lg font-bold app-text">{myStock.length}</div><div className="app-text-dim">سجلات</div></div>
            <div><div className="text-lg font-bold text-emerald-400">{myStock.reduce((a,s)=>a+s.Currentqty,0)}</div><div className="app-text-dim">الكمية</div></div>
            <div><div className="text-lg font-bold text-red-400">{lowItems.length}</div><div className="app-text-dim">نواقص</div></div>
          </div>
        </Card>

        {lowItems.length > 0 && (
          <Card>
            <div className="font-bold text-red-400 text-sm mb-2">⚠️ الأصناف الناقصة ({lowItems.length})</div>
            <div className="space-y-1">
              {lowItems.map(s => {
                const item = db.items.find(i => i.ID === s.ItemID);
                const color = db.colors.find(c => c.ID === s.ColorID);
                return (
                  <div key={s.ID} className="flex justify-between text-xs app-text-dim py-1 border-b app-border last:border-0">
                    <span>{item?.Name} - {color?.Name}</span>
                    <span className="text-red-400 font-bold">{s.Currentqty}</span>
                  </div>
                );
              })}
            </div>
          </Card>
        )}

        <Card>
          <div className="font-bold app-text text-sm mb-2">📊 آخر الحركات</div>
          {myMovs.slice(0,5).map(m => {
            const item = db.items.find(i => i.ID === m.ItemID)?.Name || '';
            return (
              <div key={m.MoveID} className="flex justify-between text-xs py-1 border-b app-border last:border-0">
                <span className="app-text">{item} ({m.Qty})</span>
                <span className="app-text-dim">{m.Date.split('T')[0]}</span>
              </div>
            );
          })}
          {myMovs.length === 0 && <p className="text-xs app-text-dim text-center py-2">لا توجد حركات في هذه الفترة</p>}
        </Card>

      </div>
    </div>
  );
}
