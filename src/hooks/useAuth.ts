import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';
import type { AuthUser } from '../types/database';

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isChecking, setIsChecking] = useState(true);

  const refreshSession = useCallback(async () => {
    setIsChecking(true);
    try {
      const res = await api.getMe();
      setUser(res.authenticated ? res.user : null);
    } catch {
      setUser(null);
    } finally {
      setIsChecking(false);
    }
  }, []);

  useEffect(() => {
    // Clean up legacy insecure localStorage keys from v1
    localStorage.removeItem('gh_token');
    localStorage.removeItem('mb_auth_user');
    localStorage.removeItem('mb_gas_url');
    sessionStorage.removeItem('mb_auth_user');
    refreshSession();
  }, [refreshSession]);

  const login = async (username: string, password: string, rememberMe: boolean) => {
    const res = await api.login(username, password, rememberMe);
    setUser(res.user);
    return res;
  };

  const logout = async () => {
    try {
      await api.logout();
    } finally {
      setUser(null);
    }
  };

  return {
    user,
    isAdmin: user?.role === 'Admin',
    isChecking,
    login,
    logout,
    refreshSession,
  };
}
