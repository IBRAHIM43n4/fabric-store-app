import { useState } from 'react';
import { useStore } from '../store';

export function LoginScreen() {
  const { login } = useStore();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = () => {
    if (!username || !password) { setError('يرجى إدخال اسم المستخدم وكلمة المرور'); return; }
    setLoading(true);
    setTimeout(() => {
      const u = login(username, password);
      if (!u) { setError('اسم المستخدم أو كلمة المرور غير صحيحة'); }
      setLoading(false);
    }, 400);
  };

  return (
    <div className="flex flex-col h-full app-bg items-center justify-center px-6" dir="rtl">
      {/* Logo */}
      <div className="mb-8 text-center">
        <div className="w-20 h-20 rounded-3xl app-primary flex items-center justify-center text-4xl mx-auto mb-4 shadow-2xl">
          🧵
        </div>
        <h1 className="text-2xl font-bold app-text">نظام إدارة المخازن</h1>
        <p className="text-sm app-text-dim mt-1">النسيجية - Textile WMS</p>
      </div>

      {/* Form */}
      <div className="w-full max-w-xs space-y-4">
        <div className="app-surface rounded-2xl p-5 shadow-xl border app-border space-y-4">
          <div>
            <label className="text-xs app-text-dim font-semibold block mb-1">اسم المستخدم</label>
            <input
              type="text"
              value={username}
              onChange={e => { setUsername(e.target.value); setError(''); }}
              placeholder="admin"
              className="w-full app-surface-2 app-text rounded-lg px-3 py-2.5 text-sm border app-border outline-none focus:ring-2 focus:ring-blue-500/50"
              onKeyDown={e => e.key === 'Enter' && handleLogin()}
            />
          </div>
          <div>
            <label className="text-xs app-text-dim font-semibold block mb-1">كلمة المرور</label>
            <input
              type="password"
              value={password}
              onChange={e => { setPassword(e.target.value); setError(''); }}
              placeholder="••••"
              className="w-full app-surface-2 app-text rounded-lg px-3 py-2.5 text-sm border app-border outline-none focus:ring-2 focus:ring-blue-500/50"
              onKeyDown={e => e.key === 'Enter' && handleLogin()}
            />
          </div>
          {error && <p className="text-red-400 text-xs text-center bg-red-500/10 rounded-lg px-3 py-2">{error}</p>}
          <button
            onClick={handleLogin}
            disabled={loading}
            className="w-full app-primary py-3 rounded-xl font-bold text-sm active:scale-95 transition disabled:opacity-60"
          >
            {loading ? '⏳ جاري الدخول...' : '🔐 دخول'}
          </button>
        </div>

        <div className="text-center space-y-1">
          <p className="text-xs app-text-dim">حسابات تجريبية:</p>
          <div className="flex gap-2 justify-center flex-wrap">
            {[
              { u: 'admin', l: 'مدير عام' },
              { u: 'manager1', l: 'مدير فرع' },
              { u: 'sales1', l: 'بائع' },
            ].map(acc => (
              <button key={acc.u} onClick={() => { setUsername(acc.u); setPassword('1234'); setError(''); }}
                className="text-[10px] app-surface-2 app-text-dim px-2 py-1 rounded-lg border app-border">
                {acc.l} ({acc.u})
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-8 text-center">
        <p className="text-[10px] app-text-dim">المطور: ibrahimbekheet 🚀</p>
        <p className="text-[10px] app-text-dim mt-0.5">v2.0.0 • P2P Sync • Offline-First</p>
      </div>
    </div>
  );
}
