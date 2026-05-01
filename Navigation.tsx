import { createContext, useContext, useState, type ReactNode } from 'react';

export type RouteName =
  | 'dashboard' | 'stock' | 'stockQuick' | 'orders' | 'customers' | 'customerProfile'
  | 'prices' | 'movements' | 'data' | 'users' | 'branches' | 'activity' | 'sync'
  | 'settings' | 'reports';

export interface Route { name: RouteName; params?: Record<string, any>; }

interface NavCtx {
  current: Route;
  push: (r: Route) => void;
  pop: () => void;
  stack: Route[];
}

const Ctx = createContext<NavCtx | null>(null);

export function NavProvider({ children }: { children: ReactNode }) {
  const [stack, setStack] = useState<Route[]>([{ name: 'dashboard' }]);
  const current = stack[stack.length - 1];

  const push = (r: Route) => setStack(prev => [...prev, r]);
  const pop = () => setStack(prev => prev.length > 1 ? prev.slice(0, -1) : prev);

  return <Ctx.Provider value={{ current, push, pop, stack }}>{children}</Ctx.Provider>;
}

export function useNav() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useNav must be used within NavProvider');
  return c;
}
