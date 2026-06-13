import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useLocation } from "wouter";

export interface AuthUser {
  id: number;
  nickname: string;
  avatar: string | null;
  role: string;
  isAdmin?: boolean;
  creditScore: number;
  hasDeposit: boolean;
  isVerified: boolean;
  mutedUntil: string | null;
  bannedUntil: string | null;
}

interface AuthCtx {
  user: AuthUser | null;
  loading: boolean;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthCtx>({ user: null, loading: true, refresh: async () => {}, logout: async () => {} });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    try {
      const r = await fetch("/api/auth/me", { credentials: "include" });
      if (r.ok) setUser(await r.json());
      else setUser(null);
    } catch { setUser(null); }
    finally { setLoading(false); }
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    setUser(null);
  };

  useEffect(() => { refresh(); }, []);

  return <Ctx.Provider value={{ user, loading, refresh, logout }}>{children}</Ctx.Provider>;
}

export function useAuth() { return useContext(Ctx); }

/** Hook that returns a guard fn — call to check login. If not logged in, redirects to /login. */
export function useLoginGate() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  return (returnTo?: string): boolean => {
    if (user) return true;
    const url = returnTo ? `/login?next=${encodeURIComponent(returnTo)}` : "/login";
    navigate(url);
    return false;
  };
}
