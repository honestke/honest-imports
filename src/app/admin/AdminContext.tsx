"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useStore } from "@/lib/store";
import type { Order, Product } from "@/lib/types";

const TOKEN_KEY = "hi-admin-token";

export interface PaymentAttempt {
  order_id: string;
  provider: string;
  status: string;
  amount: number;
  receipt: string | null;
  result_desc: string | null;
  created_at: string;
}

interface AdminCtx {
  token: string;
  payments: PaymentAttempt[];
  /** Authenticated JSON call to an admin API. Throws with the server's reason on failure. */
  call: <T = Record<string, unknown>>(path: string, init?: RequestInit) => Promise<T>;
  /** Run an order action on the server and put the updated order in the store. */
  orderAction: (id: string, body: Record<string, unknown>) => Promise<void>;
  inboxAction: (kind: "requests" | "tickets", id: string, body: Record<string, unknown>) => Promise<void>;
  reload: () => Promise<void>;
  saveState: "idle" | "saving" | "saved" | "error";
  saveError: string | null;
  signOut: () => void;
}

const Ctx = createContext<AdminCtx | null>(null);
export const useAdmin = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAdmin outside AdminProvider");
  return c;
};

/**
 * Staff sign-in for the whole dashboard. Orders, requests and tickets load
 * from the database; catalogue and pricing edits made anywhere in the
 * dashboard are saved back to the database automatically.
 */
export function AdminProvider({ children }: { children: ReactNode }) {
  const store = useStore();
  const [token, setToken] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<AdminCtx["saveState"]>("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [payments, setPayments] = useState<PaymentAttempt[]>([]);

  useEffect(() => {
    // sessionStorage is only readable after mount
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setToken(sessionStorage.getItem(TOKEN_KEY));
    setChecked(true);
  }, []);

  const signOut = useCallback(() => {
    sessionStorage.removeItem(TOKEN_KEY);
    setToken(null);
  }, []);

  const call = useCallback(
    async <T,>(path: string, init?: RequestInit): Promise<T> => {
      const res = await fetch(path, {
        ...init,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...init?.headers },
      });
      const j = await res.json().catch(() => ({ ok: false, reason: `Server responded ${res.status}` }));
      if (res.status === 401) signOut();
      if (!j.ok) throw new Error(j.reason ?? "Request failed");
      return j as T;
    },
    [token, signOut],
  );

  const { set } = store;
  const reload = useCallback(async () => {
    const [o, r, t] = await Promise.all([
      call<{ orders: Order[]; payments: PaymentAttempt[] }>("/api/admin/orders"),
      call<{ items: never[] }>("/api/admin/inbox/requests"),
      call<{ items: never[] }>("/api/admin/inbox/tickets"),
    ]);
    set("orders", o.orders);
    setPayments(o.payments);
    set("requests", r.items);
    set("tickets", t.items);
  }, [call, set]);

  useEffect(() => {
    if (!token) return;
    // loads server state when signed in
    // eslint-disable-next-line react-hooks/set-state-in-effect
    reload().catch((e) => setError((e as Error).message));
  }, [token, reload]);

  const orderAction = useCallback(
    async (id: string, body: Record<string, unknown>) => {
      const j = await call<{ order: Order }>(`/api/admin/orders/${id}`, { method: "PATCH", body: JSON.stringify(body) });
      set("orders", (os) => os.map((o) => (o.id === id ? j.order : o)));
    },
    [call, set],
  );

  const inboxAction = useCallback(
    async (kind: "requests" | "tickets", id: string, body: Record<string, unknown>) => {
      const j = await call<{ item: never }>(`/api/admin/inbox/${kind}/${id}`, { method: "PATCH", body: JSON.stringify(body) });
      set(kind, (xs: { id: string }[]) => xs.map((x) => (x.id === id ? j.item : x)) as never);
    },
    [call, set],
  );

  /* ---- autosave catalogue, categories and pricing settings ---- */
  const base = useRef<{ products: Map<string, string>; categories: string; settings: string } | null>(null);
  const snapshot = useCallback(
    () => ({
      products: new Map(store.products.map((p) => [p.id, JSON.stringify(p)])),
      categories: JSON.stringify(store.categories),
      settings: JSON.stringify(store.settings),
    }),
    [store.products, store.categories, store.settings],
  );

  useEffect(() => {
    if (store.catalogSource !== "server" || !token) return;
    const now = snapshot();
    if (!base.current) {
      base.current = now; // first server copy: nothing to save
      return;
    }
    const prev = base.current;
    const upsert: Product[] = store.products.filter((p) => prev.products.get(p.id) !== now.products.get(p.id));
    const remove = [...prev.products.keys()].filter((id) => !now.products.has(id));
    const catsChanged = prev.categories !== now.categories;
    const settingsChanged = prev.settings !== now.settings;
    if (!upsert.length && !remove.length && !catsChanged && !settingsChanged) return;
    const timer = setTimeout(async () => {
      setSaveState("saving");
      try {
        await call("/api/admin/catalog", {
          method: "PUT",
          body: JSON.stringify({
            products: { upsert, remove },
            ...(catsChanged ? { categories: store.categories } : {}),
            ...(settingsChanged ? { settings: store.settings } : {}),
          }),
        });
        base.current = now;
        setSaveState("saved");
        setSaveError(null);
      } catch (e) {
        setSaveState("error");
        setSaveError((e as Error).message);
      }
    }, 700);
    return () => clearTimeout(timer);
  }, [store.catalogSource, store.products, store.categories, store.settings, token, snapshot, call]);

  if (!checked) return <p className="text-slate-500">Loading…</p>;

  if (!token) {
    return (
      <div className="card mx-auto mt-6 max-w-xl p-5 text-sm">
        <h2 className="font-bold text-navy-900">Staff sign-in</h2>
        <p className="mt-1 text-slate-600">
          Enter the admin access token (ADMIN_TOKEN in the hosting environment). It is kept for this browser tab only.
        </p>
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            sessionStorage.setItem(TOKEN_KEY, draft.trim());
            setToken(draft.trim());
            setDraft("");
            setError(null);
          }}
        >
          <input className="input" type="password" autoComplete="off" aria-label="Admin access token" value={draft} onChange={(e) => setDraft(e.target.value)} />
          <button className="btn-primary" disabled={draft.trim().length < 16}>Sign in</button>
        </form>
        {error && <p className="mt-2 text-red-700">{error}</p>}
      </div>
    );
  }

  return (
    <Ctx.Provider value={{ token, payments, call, orderAction, inboxAction, reload, saveState, saveError, signOut }}>
      {error && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {children}
    </Ctx.Provider>
  );
}
