import { createContext, useContext, useEffect, useState, useCallback, useRef, type ReactNode } from 'react';
import type { Database, User, ScreenKey, ActionKey } from './types';
import { loadDB, saveDB, uid, nowIso, resetDB } from './db';

// ─── PeerJS dynamic import ───────────────────────────────────────────────────
let PeerClass: any = null;
async function getPeer() {
  if (!PeerClass) {
    try {
      const mod = await import('peerjs');
      PeerClass = mod.Peer || mod.default;
    } catch { PeerClass = null; }
  }
  return PeerClass;
}

// ─── Delta compression helpers ───────────────────────────────────────────────
interface Delta {
  type: 'full' | 'patch';
  table?: string;
  op?: 'upsert' | 'delete';
  payload?: any;
  db?: Database;
  ts: number;
}

function applyDelta(db: Database, delta: Delta): Database {
  if (delta.type === 'full' && delta.db) return delta.db;
  if (delta.type === 'patch' && delta.table && delta.op) {
    const tbl = delta.table as keyof Database;
    const arr = db[tbl] as any[];
    if (delta.op === 'upsert') {
      const items = Array.isArray(delta.payload) ? delta.payload : [delta.payload];
      const key = getKey(tbl);
      const newArr = [...arr];
      items.forEach((item: any) => {
        const idx = newArr.findIndex((x: any) => x[key] === item[key]);
        if (idx >= 0) newArr[idx] = item;
        else newArr.unshift(item);
      });
      return { ...db, [tbl]: newArr };
    }
    if (delta.op === 'delete') {
      const key = getKey(tbl);
      return { ...db, [tbl]: arr.filter((x: any) => x[key] !== delta.payload) };
    }
  }
  return db;
}

function getKey(tbl: keyof Database): string {
  const map: Partial<Record<keyof Database, string>> = {
    branches: 'BranchID', users: 'UserID', items: 'ID', colors: 'ID',
    units: 'ID', sources: 'ID', stock: 'ID', prices: 'PriceID',
    orders: 'OrderID', customers: 'CustID', followups: 'LogID',
    movements: 'MoveID', activities: 'ID',
  };
  return map[tbl] || 'ID';
}

// ─── Context types ────────────────────────────────────────────────────────────
interface StoreCtx {
  db: Database;
  setDB: (updater: (d: Database) => Database) => void;
  currentUser: User | null;
  login: (username: string, password: string) => User | null;
  logout: () => void;
  can: (screen: ScreenKey, action?: ActionKey) => boolean;
  canHost: () => boolean;
  logActivity: (action: string, details: string) => void;
  currentBranchId: () => string | null;
  // P2P
  isHosting: boolean;
  peerID: string;
  connectedPeers: string[];
  latency: number;
  startHosting: () => Promise<void>;
  stopHosting: () => void;
  joinHost: (hostId: string) => Promise<void>;
  disconnect: () => void;
  syncProgress: number;
  // Reset
  resetAllData: () => void;
  // Smart stock merge
  smartAddStock: (record: any) => void;
  smartMergeImport: (importedDB: Partial<Database>) => void;
}

const Ctx = createContext<StoreCtx | null>(null);
const SESSION_KEY = 'tw_session_user';

export function StoreProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<Database>(() => loadDB());
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  });

  // P2P state
  const [isHosting, setIsHosting] = useState(false);
  const [peerID, setPeerID] = useState('');
  const [connectedPeers, setConnectedPeers] = useState<string[]>([]);
  const [latency, setLatency] = useState(0);
  const [syncProgress, setSyncProgress] = useState(0);

  const peerRef = useRef<any>(null);
  const connectionsRef = useRef<Map<string, any>>(new Map());
  const sendBufferRef = useRef<{ timer: any; pending: Delta[] }>({ timer: null, pending: [] });
  const ackTimeouts = useRef<Map<string, any>>(new Map());

  // Theme + scale
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', db.settings.theme);
    document.documentElement.style.fontSize = (db.settings.fontSize || 14) + 'px';
  }, [db.settings.theme, db.settings.fontSize]);

  // ── setDB with P2P broadcast ──────────────────────────────────────────────
  const setDB = useCallback((updater: (d: Database) => Database) => {
    setDb(prev => {
      const next = updater(prev);
      saveDB(next);
      // broadcast full db to peers (buffered)
      if (connectionsRef.current.size > 0) {
        const delta: Delta = { type: 'full', db: next, ts: Date.now() };
        scheduleBuffer(delta);
      }
      return next;
    });
  }, []);

  // ── Buffer system (100ms) ─────────────────────────────────────────────────
  function scheduleBuffer(delta: Delta) {
    sendBufferRef.current.pending.push(delta);
    if (sendBufferRef.current.timer) clearTimeout(sendBufferRef.current.timer);
    sendBufferRef.current.timer = setTimeout(() => {
      const deltas = sendBufferRef.current.pending;
      sendBufferRef.current.pending = [];
      sendBufferRef.current.timer = null;
      // send last full db or merge patches
      const last = deltas[deltas.length - 1];
      broadcastToAll(last);
    }, 100);
  }

  function broadcastToAll(delta: Delta) {
    connectionsRef.current.forEach((conn, peerId) => {
      try {
        if (conn.open) {
          conn.send(delta);
          // set ack timeout
          const to = setTimeout(() => {
            // retry once
            try { if (conn.open) conn.send(delta); } catch { }
          }, 3000);
          ackTimeouts.current.set(peerId + delta.ts, to);
        }
      } catch { }
    });
  }

  // ── Start Hosting ─────────────────────────────────────────────────────────
  const startHosting = useCallback(async () => {
    try {
      const Peer = await getPeer();
      if (!Peer) { alert('PeerJS غير متاح'); return; }
      if (peerRef.current) { peerRef.current.destroy(); }

      const peer = new Peer(undefined, { debug: 0 });
      peerRef.current = peer;

      peer.on('open', (id: string) => {
        setPeerID(id);
        setIsHosting(true);
      });

      peer.on('connection', (conn: any) => {
        conn.on('open', () => {
          connectionsRef.current.set(conn.peer, conn);
          setConnectedPeers(prev => [...new Set([...prev, conn.peer])]);
          // send full db
          conn.send({ type: 'full', db: db, ts: Date.now() });
        });

        conn.on('data', (delta: any) => {
          if (delta.type === 'ack') {
            const key = conn.peer + (delta as any).originalTs;
            const to = ackTimeouts.current.get(key);
            if (to) { clearTimeout(to); ackTimeouts.current.delete(key); }
            return;
          }
          // apply & rebroadcast
          setDb(prev => {
            const next = applyDelta(prev, delta);
            saveDB(next);
            // rebroadcast to others
            connectionsRef.current.forEach((c, pid) => {
              if (pid !== conn.peer && c.open) c.send(delta);
            });
            return next;
          });
        });

        conn.on('close', () => {
          connectionsRef.current.delete(conn.peer);
          setConnectedPeers(prev => prev.filter(p => p !== conn.peer));
        });
      });

      peer.on('error', () => {
        setIsHosting(false);
        setPeerID('');
      });
    } catch (e) {
      console.error(e);
    }
  }, [db]);

  const stopHosting = useCallback(() => {
    if (peerRef.current) { peerRef.current.destroy(); peerRef.current = null; }
    setIsHosting(false);
    setPeerID('');
    setConnectedPeers([]);
    connectionsRef.current.clear();
  }, []);

  // ── Join Host ─────────────────────────────────────────────────────────────
  const joinHost = useCallback(async (hostId: string) => {
    try {
      const Peer = await getPeer();
      if (!Peer) { alert('PeerJS غير متاح'); return; }
      if (peerRef.current) { peerRef.current.destroy(); }

      const peer = new Peer(undefined, { debug: 0 });
      peerRef.current = peer;

      peer.on('open', () => {
        const conn = peer.connect(hostId, { reliable: true, serialization: 'json' });
        connectionsRef.current.set(hostId, conn);

        conn.on('open', () => {
          setConnectedPeers([hostId]);
        });

        const pingStart = Date.now();
        conn.on('data', (delta: Delta) => {
          if (!delta) return;
          const lat = Date.now() - pingStart;
          setLatency(lat);
          // send ack
          try { conn.send({ type: 'ack', originalTs: delta.ts }); } catch { }

          if (delta.type === 'full' && delta.db) {
            setSyncProgress(100);
            setDb(() => { saveDB(delta.db!); return delta.db!; });
            setTimeout(() => setSyncProgress(0), 1000);
          } else {
            setDb(prev => {
              const next = applyDelta(prev, delta);
              saveDB(next);
              return next;
            });
          }
        });

        conn.on('close', () => {
          setConnectedPeers([]);
          // auto-failover: try next available host
        });
      });
    } catch (e) {
      console.error(e);
    }
  }, []);

  const disconnect = useCallback(() => {
    if (peerRef.current) { peerRef.current.destroy(); peerRef.current = null; }
    setConnectedPeers([]);
    connectionsRef.current.clear();
  }, []);

  // ── Auth ──────────────────────────────────────────────────────────────────
  const login = useCallback((username: string, password: string): User | null => {
    const u = db.users.find(x => x.Username.toLowerCase() === username.toLowerCase() && x.Password === password);
    if (u) {
      const updated = { ...u, LastLogin: nowIso() };
      setDB(d => ({
        ...d,
        users: d.users.map(x => x.UserID === u.UserID ? updated : x),
        activities: [{ ID: uid('A'), UserID: u.UserID, UserName: u.DisplayName, Action: 'دخول', Details: 'تسجيل دخول', Date: nowIso(), BranchID: u.BranchID }, ...d.activities],
      }));
      setCurrentUser(updated);
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(updated));
      return updated;
    }
    return null;
  }, [db.users, setDB]);

  const logout = useCallback(() => {
    if (currentUser) {
      setDB(d => ({
        ...d,
        activities: [{ ID: uid('A'), UserID: currentUser.UserID, UserName: currentUser.DisplayName, Action: 'خروج', Details: '', Date: nowIso(), BranchID: currentUser.BranchID }, ...d.activities],
      }));
    }
    setCurrentUser(null);
    sessionStorage.removeItem(SESSION_KEY);
  }, [currentUser, setDB]);

  const can = useCallback((screen: ScreenKey, action?: ActionKey) => {
    if (!currentUser) return false;
    if (currentUser.UserType === 'admin') return true;
    if (!currentUser.Permissions.screens.includes(screen)) return false;
    if (action && !currentUser.Permissions.actions.includes(action)) return false;
    return true;
  }, [currentUser]);

  const canHost = useCallback(() => {
    if (!currentUser) return false;
    if (currentUser.UserType === 'admin') return true;
    return !!currentUser.Permissions.canHost;
  }, [currentUser]);

  const logActivity = useCallback((action: string, details: string) => {
    if (!currentUser) return;
    setDB(d => ({
      ...d,
      activities: [{ ID: uid('A'), UserID: currentUser.UserID, UserName: currentUser.DisplayName, Action: action, Details: details, Date: nowIso(), BranchID: currentUser.BranchID }, ...d.activities].slice(0, 1000),
    }));
  }, [currentUser, setDB]);

  const currentBranchId = useCallback(() => {
    if (!currentUser) return null;
    if (currentUser.UserType === 'admin') return null;
    return currentUser.BranchID;
  }, [currentUser]);

  // ── Reset ─────────────────────────────────────────────────────────────────
  const resetAllData = useCallback(() => {
    const fresh = resetDB();
    setDb(fresh);
    setCurrentUser(null);
    sessionStorage.removeItem(SESSION_KEY);
  }, []);

  // ── Smart Stock Merge ─────────────────────────────────────────────────────
  const smartAddStock = useCallback((record: any) => {
    setDB(d => {
      const existing = d.stock.find(s =>
        s.ItemID === record.ItemID &&
        s.ColorID === record.ColorID &&
        s.PoolNo === record.PoolNo &&
        s.BranchID === record.BranchID
      );
      if (existing) {
        return {
          ...d,
          stock: d.stock.map(s => s.ID === existing.ID
            ? { ...s, Currentqty: s.Currentqty + record.Currentqty, CurrentRolls: s.CurrentRolls + record.CurrentRolls, SyncStatus: 'pending' as const }
            : s
          ),
        };
      }
      return { ...d, stock: [{ ...record, SyncStatus: 'pending' as const }, ...d.stock] };
    });
  }, [setDB]);

  // ── Smart Import Merge ────────────────────────────────────────────────────
  const smartMergeImport = useCallback((importedDB: Partial<Database>) => {
    setDB(d => {
      let next = { ...d };
      if (importedDB.stock) {
        let newStock = [...d.stock];
        importedDB.stock.forEach((rec: any) => {
          const idx = newStock.findIndex(s =>
            s.ItemID === rec.ItemID && s.ColorID === rec.ColorID && s.PoolNo === rec.PoolNo && s.BranchID === rec.BranchID
          );
          if (idx >= 0) {
            newStock[idx] = { ...newStock[idx], Currentqty: newStock[idx].Currentqty + rec.Currentqty, CurrentRolls: newStock[idx].CurrentRolls + rec.CurrentRolls, SyncStatus: 'pending' };
          } else {
            newStock.unshift({ ...rec, SyncStatus: 'pending' });
          }
        });
        next.stock = newStock;
      }
      // merge other tables by ID
      const tables: (keyof Database)[] = ['branches', 'items', 'colors', 'units', 'sources', 'prices', 'orders', 'customers', 'movements', 'activities'];
      tables.forEach(tbl => {
        if (importedDB[tbl]) {
          const key = getKey(tbl);
          const existing = next[tbl] as any[];
          const incoming = importedDB[tbl] as any[];
          const merged = [...existing];
          incoming.forEach((item: any) => {
            const idx = merged.findIndex((x: any) => x[key] === item[key]);
            if (idx >= 0) merged[idx] = item;
            else merged.unshift(item);
          });
          (next as any)[tbl] = merged;
        }
      });
      return next;
    });
  }, [setDB]);

  return (
    <Ctx.Provider value={{
      db, setDB, currentUser, login, logout, can, canHost, logActivity, currentBranchId,
      isHosting, peerID, connectedPeers, latency, startHosting, stopHosting, joinHost, disconnect,
      syncProgress, resetAllData, smartAddStock, smartMergeImport,
    }}>
      {children}
    </Ctx.Provider>
  );
}

export function useStore() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useStore must be used within StoreProvider');
  return c;
}
