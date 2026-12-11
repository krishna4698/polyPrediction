import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import type { AuthUser } from "../types";
import {
  login as apiLogin,
  signup as apiSignup,
  logout as apiLogout,
  me as apiMe,
} from "../api";
import { AuthModal } from "../components/auth/AuthModal";
import { subscribeUser } from "../ws";

type Mode = "login" | "signup";

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean; // true until the initial session check finishes
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
  refreshUser: () => Promise<void>;
  openAuth: (mode?: Mode) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<Mode | null>(null);

  // Ask the backend "who am I?" using the httpOnly cookie. This restores the
  // session on a page refresh — no token is stored in JS.
  const checkAuth = useCallback(async () => {
    setLoading(true);
    try {
      setUser(await apiMe());
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const refreshUser = useCallback(async () => {
    try {
      const fresh = await apiMe();
      if (fresh) setUser(fresh);
    } catch {
      /* ignore transient refresh failure */
    }
  }, []);

  // Silently refresh user profile/balance when deposits confirm or orders fill/cancel
  // (avoids toggling `loading` so the header doesn't flicker).
  useEffect(() => {
    if (!user?.id) return;
    return subscribeUser(user.id, () => {
      void refreshUser();
    });
  }, [user?.id, refreshUser]);

  const login = useCallback(
    async (email: string, password: string) => {
      await apiLogin({ email, password });
      await checkAuth(); // load the fresh profile once the cookie is set
    },
    [checkAuth]
  );

  const signup = useCallback(
    async (email: string, username: string, password: string) => {
      await apiSignup({ email, username, password }); // backend auto-logs-in
      await checkAuth();
    },
    [checkAuth]
  );

  const logout = useCallback(async () => {
    await apiLogout();
    setUser(null);
  }, []);

  const openAuth = useCallback((mode: Mode = "login") => setModal(mode), []);

  return (
    <AuthContext.Provider
      value={{ user, loading, login, signup, logout, checkAuth, refreshUser, openAuth }}
    >
      {children}
      {modal && (
        <AuthModal mode={modal} setMode={setModal} onClose={() => setModal(null)} />
      )}
    </AuthContext.Provider>
  );
}
