import { createContext, ReactNode, useContext, useState } from 'react';
import { login as apiLogin, logout as apiLogout } from './services/admin.service';

interface AuthState {
  admin: { name: string; email: string } | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<AuthState['admin']>(() => {
    const raw = localStorage.getItem('azsa_admin');
    return raw && localStorage.getItem('azsa_token') ? JSON.parse(raw) : null;
  });
  const value: AuthState = {
    admin,
    login: async (email, password) => {
      const a = await apiLogin(email, password);
      localStorage.setItem('azsa_admin', JSON.stringify(a));
      setAdmin(a);
    },
    logout: () => {
      apiLogout();
      localStorage.removeItem('azsa_admin');
      setAdmin(null);
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}
