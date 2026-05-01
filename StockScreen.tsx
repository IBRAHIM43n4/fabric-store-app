import { useStore } from '../store';
import { useNav } from '../Navigation';
import { Header, Card, EmptyState, Badge } from '../UI';
import { useState } from 'react';

export function StockScreen() {
  const { db, currentBranchId } = useStore();
  const nav = useNav();
  const branchId = currentBranchId();
  const [search, setSearch] = useState('');
  const [filterBranch, setFilterBranch] = useState('');

  const stock = db.stock.filter(s => {
    const item = db.items.find(i => i.ID === s.ItemID);
    const color = db.colors.find(c => c.ID === s.ColorID);
    const matchBranch = branchId ? s.BranchID === branchId : (!filterBranch || s.BranchID === filterBranch);
    const matchSearch = !search || item?.Name.includes(search) || color?.Name.includes(search) || s.PoolNo.includes(search);
    return matchBranch && matchSearch;
  });

  const handleShare = () => {
    const text = stock.map(s => {
      const item = db.items.find(i => i.ID === s.ItemID)?.Name || s.ItemID;
      const color = db.colors.find(c => c.ID === s.ColorID)?.Name || '';
      return `${item} | ${color} | حوض: ${s.PoolNo} | ${s.Currentqty} وحدة`;
    }).join('\n');
    if (navigator.share) navigator.share({ title: 'تقرير المخزون', text });
    else navigator.clipboard?.writeText(text);
  };

  const handlePrint = () => {
    const w = window.open('', '_blank');
    if (!w) return;
    const rows = stock.map(s => {
      const item = db.items.find(i => i.ID === s.ItemID)?.Name || '';
      const color = db.colors.find(c => c.ID === s.ColorID)?.Name || '';
      const unit = db.units.find(u => u.ID === s.UnitID)?.Name || '';
      const branch = db.branches.find(b => b.BranchID === s.BranchID)?.BranchName || '';
      return `<tr><td>${item}</td><td>${color}</td><td>${s.PoolNo}</td><td>${s.Currentqty}</td><td>${s.CurrentRolls}</td><td>${unit}</td><td>${branch}</td><td>${s.Date}</td></tr>`;
    }).join('');
    w.document.write(`<html dir="rtl"><head><title>المخزون</title><style>body{font-family:Arial}table{width:100%;border-collapse:collapse}td,th{border:1px solid #ccc;padding:4px;font-size:12px}</style></head><body><h2>تقرير المخزون</h2><table><thead><tr><th>الصنف</th><th>اللون</th><th>الحوض</th><th>الكمية</th><th>الأتواب</th><th>الوحدة</th><th>الفرع</th><th>التاريخ</th></tr></thead><tbody>${rows}</tbody></table></body></html>`);
    w.document.close(); w.print();
  };

  return (
    <div className="flex flex-col h-full app-bg" dir="rtl">
      <Header
        title="المخزون"
        onBack={() => nav.pop()}
        right={
          <div className="flex gap-2">
            <button onClick={handleShare} className="text-white/90 text-lg">📤</button>
            <button onClick={handlePrint} className="text-white/90 text-lg">🖨️</button>
          </div>
        }
      />
      <div className="px-3 pt-3 pb-2 shrink-0 space-y-2">
        <input
          value={search} onChange={e => setSearch(e.target.value)}
          placeholder="🔍 بحث بالصنف / اللون / الحوض..."
          className="w-full app-surface-2 app-text rounded-lg px-3 py-2 text-sm border app-border outline-none"
        />
        {!branchId && (
          <select value={filterBranch} onChange={e => setFilterBranch(e.target.value)} className="w-full app-surface-2 app-text rounded-lg px-3 py-2 text-sm border app-border outline-none">
            <option value="">كل الفروع</option>
            {db.branches.map(b => <option key={b.BranchID} value={b.BranchID}>{b.BranchName}</option>)}
          </select>
        )}
        <div className="flex justify-between text-xs app-text-dim px-1">
          <span>{stock.length} سجل</span>
          <span>إجمالي: {stock.reduce((a,s) => a+s.Currentqty,0)} وحدة</span>
        </div>
      </div>
      <div className="flex-1 scroll-y px-3 pb-4 space-y-2">
        {stock.length === 0 && <EmptyState icon="📦" text="لا يوجد مخزون" />}
        {stock.map(s => {
          const item = db.items.find(i => i.ID === s.ItemID);
          const color = db.colors.find(c => c.ID === s.ColorID);
          const unit = db.units.find(u => u.ID === s.UnitID);
          const branch = db.branches.find(b => b.BranchID === s.BranchID);
          const isLow = s.Currentqty < db.settings.lowStockThreshold;
          return (
            <Card key={s.ID} onClick={() => nav.push({ name: 'stockQuick', params: { prefill: s } })}>
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-bold text-sm app-text">{item?.Name || '—'}</span>
                    <Badge color={isLow ? 'red' : 'green'}>{isLow ? '⚠️ ناقص' : '✅ كافي'}</Badge>
                  </div>
                  <div className="flex gap-3 text-xs app-text-dim flex-wrap">
                    <span>🎨 {color?.Name || '—'}</span>
                    <span>🏊 {s.PoolNo}</span>
                    <span>📏 {unit?.Name || '—'}</span>
                    {!branchId && <span>🏢 {branch?.BranchName || '—'}</span>}
                  </div>
                </div>
                <div className="text-left shrink-0 ml-2">
                  <div className={`text-xl font-bold ${isLow ? 'text-red-400' : 'text-emerald-400'}`}>{s.Currentqty}</div>
                  <div className="text-[10px] app-text-dim">{s.CurrentRolls} تُوب</div>
                </div>
              </div>
              {s.Note && <p className="text-[11px] app-text-dim mt-1 truncate">📝 {s.Note}</p>}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
