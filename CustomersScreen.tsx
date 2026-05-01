import { useState } from 'react';
import { useStore } from '../store';
import { useNav } from '../Navigation';
import { Header, Card, Button, Modal, Input, EmptyState, Toast } from '../UI';
import { uid, nowIso } from '../db';
import type { Customer } from '../types';

export function CustomersScreen() {
  const { db, setDB, can, currentBranchId, logActivity } = useStore();
  const nav = useNav();
  const branchId = currentBranchId();
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [toast, setToast] = useState('');
  const [form, setForm] = useState<Partial<Customer>>({});

  const customers = db.customers.filter(c => {
    const matchBranch = !branchId || c.BranchID === branchId;
    const matchSearch = !search || c.CustName.includes(search) || c.FactoryName.includes(search) || c.Phone.includes(search);
    return matchBranch && matchSearch;
  });

  const saveCustomer = () => {
    if (!form.CustName) { setToast('اسم العميل مطلوب'); return; }
    const cust: Customer = {
      CustID: uid('CU'), CustName: form.CustName || '', FactoryName: form.FactoryName || '',
      Phone: form.Phone || '', SocialMedia: form.SocialMedia || '', Address: form.Address || '',
      RawMaterials: form.RawMaterials || '', FinishingType: form.FinishingType || '',
      MainNotes: form.MainNotes || '', CreatedDate: nowIso(), BranchID: branchId || 'B1',
    };
    setDB(d => ({ ...d, customers: [cust, ...d.customers] }));
    logActivity('إضافة عميل', cust.CustName);
    setShowAdd(false);
    setForm({});
    setToast('✅ تم إضافة العميل');
  };

  return (
    <div className="flex flex-col h-full app-bg" dir="rtl">
      <Header title="العملاء" onBack={() => nav.pop()}
        right={can('customers','add') && <button onClick={() => setShowAdd(true)} className="text-white/90 text-xl">➕</button>}
      />
      <div className="px-3 pt-3 pb-2 shrink-0">
        <input value={search} onChange={e => setSearch(e.target.value)}
          placeholder="🔍 بحث بالاسم / المصنع / الهاتف..."
          className="w-full app-surface-2 app-text rounded-lg px-3 py-2 text-sm border app-border outline-none" />
      </div>
      <div className="flex-1 scroll-y px-3 pb-4 space-y-2">
        {customers.length === 0 && <EmptyState icon="👥" text="لا يوجد عملاء" />}
        {customers.map(c => (
          <Card key={c.CustID} onClick={() => nav.push({ name: 'customerProfile', params: { id: c.CustID } })}>
            <div className="flex items-center justify-between">
              <div>
                <div className="font-semibold app-text">{c.CustName}</div>
                <div className="text-xs app-text-dim">{c.FactoryName} | {c.Phone}</div>
              </div>
              <span className="text-2xl">👤</span>
            </div>
          </Card>
        ))}
      </div>

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="إضافة عميل جديد"
        footer={<Button onClick={saveCustomer} className="w-full">💾 حفظ</Button>}>
        <div className="space-y-3">
          <Input label="اسم العميل *" value={form.CustName||''} onChange={v => setForm(f=>({...f,CustName:v}))} />
          <Input label="اسم المصنع" value={form.FactoryName||''} onChange={v => setForm(f=>({...f,FactoryName:v}))} />
          <Input label="الهاتف" value={form.Phone||''} onChange={v => setForm(f=>({...f,Phone:v}))} type="tel" />
          <Input label="وسائل التواصل" value={form.SocialMedia||''} onChange={v => setForm(f=>({...f,SocialMedia:v}))} />
          <Input label="العنوان" value={form.Address||''} onChange={v => setForm(f=>({...f,Address:v}))} />
          <Input label="المواد الخام" value={form.RawMaterials||''} onChange={v => setForm(f=>({...f,RawMaterials:v}))} />
          <Input label="نوع التشطيب" value={form.FinishingType||''} onChange={v => setForm(f=>({...f,FinishingType:v}))} />
          <Input label="ملاحظات" value={form.MainNotes||''} onChange={v => setForm(f=>({...f,MainNotes:v}))} />
        </div>
      </Modal>

      {toast && <Toast message={toast} onClose={() => setToast('')} />}
    </div>
  );
}

export function CustomerProfileScreen({ id }: { id?: string }) {
  const { db, setDB, can, logActivity } = useStore();
  const nav = useNav();
  const [toast, setToast] = useState('');
  const [editing, setEditing] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const [logDetails, setLogDetails] = useState('');
  const [nextAction, setNextAction] = useState('');

  const cust = db.customers.find(c => c.CustID === id);
  const [form, setForm] = useState<Partial<Customer>>(cust || {});
  const logs = db.followups.filter(l => l.CustID === id);

  if (!cust) return <div className="flex flex-col h-full app-bg" dir="rtl"><Header title="العميل" onBack={() => nav.pop()} /><EmptyState icon="❓" text="العميل غير موجود" /></div>;

  const handleShare = () => {
    const text = `👤 ${cust.CustName}\n🏭 ${cust.FactoryName}\n📞 ${cust.Phone}\n📍 ${cust.Address}`;
    if (navigator.share) navigator.share({ title: 'بيانات عميل', text });
    else navigator.clipboard?.writeText(text);
  };

  const handlePrint = () => {
    const w = window.open('', '_blank');
    if (!w) return;
    w.document.write(`<html dir="rtl"><body style="font-family:Arial;padding:20px"><h2>${cust.CustName}</h2><p>المصنع: ${cust.FactoryName}</p><p>الهاتف: ${cust.Phone}</p><p>العنوان: ${cust.Address}</p><p>المواد: ${cust.RawMaterials}</p><p>التشطيب: ${cust.FinishingType}</p></body></html>`);
    w.document.close(); w.print();
  };

  const saveEdit = () => {
    setDB(d => ({ ...d, customers: d.customers.map(c => c.CustID === id ? { ...c, ...form } : c) }));
    logActivity('تعديل عميل', cust.CustName);
    setEditing(false);
    setToast('✅ تم الحفظ');
  };

  const addLog = () => {
    if (!logDetails) return;
    setDB(d => ({ ...d, followups: [{ LogID: uid('LG'), CustID: id!, LogDate: nowIso(), LogDetails: logDetails, NextAction: nextAction }, ...d.followups] }));
    setLogDetails(''); setNextAction(''); setShowLog(false);
    setToast('✅ تم إضافة المتابعة');
  };

  return (
    <div className="flex flex-col h-full app-bg" dir="rtl">
      <Header title={cust.CustName} onBack={() => nav.pop()}
        right={
          <div className="flex gap-2">
            <button onClick={handleShare} className="text-white/90">📤</button>
            <button onClick={handlePrint} className="text-white/90">🖨️</button>
          </div>
        }
      />
      <div className="flex-1 scroll-y px-3 pt-3 pb-4 space-y-3">
        <Card>
          <div className="space-y-2">
            {editing ? (
              <div className="space-y-2">
                <Input label="الاسم" value={form.CustName||''} onChange={v=>setForm(f=>({...f,CustName:v}))} />
                <Input label="المصنع" value={form.FactoryName||''} onChange={v=>setForm(f=>({...f,FactoryName:v}))} />
                <Input label="الهاتف" value={form.Phone||''} onChange={v=>setForm(f=>({...f,Phone:v}))} />
                <Input label="وسائل التواصل" value={form.SocialMedia||''} onChange={v=>setForm(f=>({...f,SocialMedia:v}))} />
                <Input label="العنوان" value={form.Address||''} onChange={v=>setForm(f=>({...f,Address:v}))} />
                <Input label="المواد الخام" value={form.RawMaterials||''} onChange={v=>setForm(f=>({...f,RawMaterials:v}))} />
                <Input label="التشطيب" value={form.FinishingType||''} onChange={v=>setForm(f=>({...f,FinishingType:v}))} />
                <Input label="ملاحظات" value={form.MainNotes||''} onChange={v=>setForm(f=>({...f,MainNotes:v}))} />
                <div className="flex gap-2">
                  <Button onClick={saveEdit} className="flex-1">💾 حفظ</Button>
                  <Button onClick={() => setEditing(false)} variant="ghost" className="flex-1">إلغاء</Button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {[
                  ['👤 الاسم', cust.CustName],
                  ['🏭 المصنع', cust.FactoryName],
                  ['📞 الهاتف', cust.Phone],
                  ['💬 التواصل', cust.SocialMedia],
                  ['📍 العنوان', cust.Address],
                  ['🧶 المواد', cust.RawMaterials],
                  ['✂️ التشطيب', cust.FinishingType],
                  ['📝 ملاحظات', cust.MainNotes],
                ].map(([label, val]) => val ? (
                  <div key={label as string} className="flex justify-between text-sm">
                    <span className="app-text-dim">{label}</span>
                    <span className="app-text font-medium">{val}</span>
                  </div>
                ) : null)}
                <div className="flex gap-2 mt-3 flex-wrap">
                  {cust.Phone && <a href={`https://wa.me/${cust.Phone}`} target="_blank" rel="noreferrer" className="bg-green-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold">💬 واتساب</a>}
                  {cust.Address && <a href={`https://maps.google.com/?q=${encodeURIComponent(cust.Address)}`} target="_blank" rel="noreferrer" className="bg-blue-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold">📍 خرائط</a>}
                  {cust.SocialMedia && <a href={cust.SocialMedia.startsWith('http') ? cust.SocialMedia : `https://${cust.SocialMedia}`} target="_blank" rel="noreferrer" className="bg-purple-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold">🌐 تواصل</a>}
                  {can('customers','edit') && <Button onClick={() => setEditing(true)} variant="ghost" className="text-xs py-1.5">✏️ تعديل</Button>}
                </div>
              </div>
            )}
          </div>
        </Card>

        {/* Follow-ups */}
        <div className="flex justify-between items-center">
          <h3 className="font-bold app-text text-sm">سجل المتابعة ({logs.length})</h3>
          <Button onClick={() => setShowLog(true)} className="text-xs py-1 px-2">+ متابعة</Button>
        </div>
        {logs.map(l => (
          <Card key={l.LogID}>
            <div className="text-xs app-text-dim">{l.LogDate.split('T')[0]}</div>
            <p className="text-sm app-text mt-1">{l.LogDetails}</p>
            {l.NextAction && <p className="text-xs text-amber-400 mt-1">⏭ {l.NextAction}</p>}
          </Card>
        ))}
      </div>

      <Modal open={showLog} onClose={() => setShowLog(false)} title="إضافة متابعة"
        footer={<Button onClick={addLog} className="w-full">💾 حفظ</Button>}>
        <div className="space-y-3">
          <div className="flex flex-col gap-1">
            <label className="text-xs app-text-dim font-semibold">تفاصيل المتابعة</label>
            <textarea value={logDetails} onChange={e=>setLogDetails(e.target.value)} rows={3}
              className="app-surface-2 app-text rounded-lg px-3 py-2 text-sm border app-border outline-none resize-none" />
          </div>
          <Input label="الإجراء التالي" value={nextAction} onChange={setNextAction} />
        </div>
      </Modal>

      {toast && <Toast message={toast} onClose={() => setToast('')} />}
    </div>
  );
}
