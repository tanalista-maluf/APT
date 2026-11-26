import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api, ApiError } from "@/lib/api";

type AuthState = {
  loading: boolean;
  authRequired: boolean;
  authenticated: boolean;
  login: (password: string) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    api
      .authStatus()
      .then((status) => {
        setAuthRequired(status.auth_required);
        setAuthenticated(status.authenticated);
      })
      .catch(() => {
        setAuthRequired(true);
        setAuthenticated(false);
      })
      .finally(() => setLoading(false));
  }, []);

  async function login(password: string) {
    await api.login(password);
    setAuthenticated(true);
  }

  async function logout() {
    try {
      await api.logout();
    } catch {
      // segue mesmo se a chamada falhar - o estado local manda
    }
    setAuthenticated(false);
  }

  return (
    <AuthContext.Provider value={{ loading, authRequired, authenticated, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth precisa estar dentro de <AuthProvider>");
  return ctx;
}

export { ApiError };
