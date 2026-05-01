import type { ReactNode } from 'react';

export function Header({ title, onBack, right }: { title: string; onBack?: () => void; right?: ReactNode }) {
  return (
    <div className="app-primary px-4 py-3 flex items-center gap-3 shrink-0 shadow-md" dir="rtl">
      {onBack && (
        <button onClick={onBack} className="text-white/90 text-xl w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/10">
          ←
        </button>
      )}
      <h1 className="text-base font-bold flex-1 truncate">{title}</h1>
      {right}
    </div>
  );
}

export function Card({ children, onClick, className = '' }: { children: ReactNode; onClick?: () => void; className?: string }) {
  return (
    <div onClick={onClick} className={`app-surface rounded-xl p-3 shadow-sm border app-border ${onClick ? 'active:scale-[0.98] cursor-pointer transition' : ''} ${className}`}>
      {children}
    </div>
  );
}

export function Button({ children, onClick, variant = 'primary', className = '', disabled, type = 'button' }: { children: ReactNode; onClick?: () => void; variant?: 'primary' | 'ghost' | 'danger' | 'success' | 'accent'; className?: string; disabled?: boolean; type?: 'button' | 'submit' }) {
  const styles: Record<string, string> = {
    primary: 'app-primary',
    ghost: 'app-surface-2 app-text border app-border',
    danger: 'bg-red-600 text-white',
    success: 'bg-emerald-600 text-white',
    accent: 'app-accent',
  };
  return (
    <button type={type} disabled={disabled} onClick={onClick} className={`${styles[variant]} px-4 py-2.5 rounded-lg font-semibold text-sm active:scale-95 transition disabled:opacity-50 ${className}`}>
      {children}
    </button>
  );
}

export function Input({ label, value, onChange, type = 'text', placeholder, dir }: { label?: string; value: string | number; onChange: (v: string) => void; type?: string; placeholder?: string; dir?: 'rtl' | 'ltr' }) {
  return (
    <div className="flex flex-col gap-1">
      {label && <label className="text-xs app-text-dim font-semibold">{label}</label>}
      <input
        type={type}
        value={value}
        dir={dir}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="app-surface-2 app-text rounded-lg px-3 py-2.5 text-sm border app-border outline-none focus:ring-2 focus:ring-blue-500/50"
      />
    </div>
  );
}

export function Select({ label, value, onChange, options }: { label?: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <div className="flex flex-col gap-1">
      {label && <label className="text-xs app-text-dim font-semibold">{label}</label>}
      <select value={value} onChange={(e) => onChange(e.target.value)} className="app-surface-2 app-text rounded-lg px-3 py-2.5 text-sm border app-border outline-none">
        <option value="">— اختر —</option>
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

export function Modal({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 anim-fade" onClick={onClose}>
      <div className="app-surface w-full max-w-md rounded-t-2xl sm:rounded-2xl max-h-[90%] flex flex-col anim-slide-up" onClick={e => e.stopPropagation()}>
        <div className="px-4 py-3 border-b app-border flex items-center justify-between shrink-0" dir="rtl">
          <h2 className="font-bold app-text">{title}</h2>
          <button onClick={onClose} className="app-text-dim text-xl w-8 h-8 rounded-full hover:bg-black/10">×</button>
        </div>
        <div className="scroll-y flex-1 p-4" dir="rtl">{children}</div>
        {footer && <div className="p-3 border-t app-border shrink-0" dir="rtl">{footer}</div>}
      </div>
    </div>
  );
}

export function EmptyState({ icon, text }: { icon: string; text: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 app-text-dim">
      <div className="text-5xl mb-3">{icon}</div>
      <p className="text-sm">{text}</p>
    </div>
  );
}

export function Badge({ children, color = 'blue' }: { children: ReactNode; color?: 'blue' | 'green' | 'red' | 'yellow' | 'gray' }) {
  const map: Record<string,string> = {
    blue: 'bg-blue-500/20 text-blue-400',
    green: 'bg-emerald-500/20 text-emerald-400',
    red: 'bg-red-500/20 text-red-400',
    yellow: 'bg-amber-500/20 text-amber-400',
    gray: 'bg-slate-500/20 text-slate-400',
  };
  return <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${map[color]}`}>{children}</span>;
}

export function Toast({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[100] app-surface px-5 py-3 rounded-full shadow-2xl border app-border anim-slide-up text-sm app-text" onAnimationEnd={() => setTimeout(onClose, 1800)}>
      {message}
    </div>
  );
}

export function useToast() {
  const [msg, setMsg] = useState('');
  const show = (m: string) => setMsg(m);
  const el = msg ? <Toast message={msg} onClose={() => setMsg('')} /> : null;
  return { show, el };
}

import { useState } from 'react';
