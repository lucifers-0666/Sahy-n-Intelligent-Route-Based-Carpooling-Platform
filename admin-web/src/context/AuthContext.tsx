import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { adminApi } from '../services/api';

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: string;
  roleLabel?: string;
  accountStatus?: string;
  lastLoginAt?: string;
  effectivePermissions: string[];
}

interface AuthContextType {
  user: AdminUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const ADMIN_ROLES = [
  'super_admin',
  'operations_admin',
  'verification_admin',
  'safety_officer',
  'support_admin',
  'finance_admin',
  'readonly_auditor',
  'custom',
  'admin',
  'support_lead',
];

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const clearSession = useCallback(() => {
    localStorage.removeItem('sahyan_admin_token');
    localStorage.removeItem('sahyan_admin_user');
    setToken(null);
    setUser(null);
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const me = await adminApi.getMe();
      const updatedUser: AdminUser = {
        id: me.user._id || me.user.id,
        name: me.user.name,
        email: me.user.email,
        phone: me.user.phone,
        role: me.user.role,
        roleLabel: me.roleLabel,
        accountStatus: me.user.accountStatus,
        lastLoginAt: me.user.lastLoginAt,
        effectivePermissions: me.effectivePermissions || [],
      };
      localStorage.setItem('sahyan_admin_user', JSON.stringify(updatedUser));
      setUser(updatedUser);
    } catch {
      clearSession();
    }
  }, [clearSession]);

  useEffect(() => {
    const savedToken = localStorage.getItem('sahyan_admin_token');
    const savedUserStr = localStorage.getItem('sahyan_admin_user');

    if (savedToken && savedUserStr) {
      try {
        const savedUser = JSON.parse(savedUserStr);
        if (ADMIN_ROLES.includes(savedUser.role)) {
          setToken(savedToken);
          setUser({
            ...savedUser,
            effectivePermissions: Array.isArray(savedUser.effectivePermissions)
              ? savedUser.effectivePermissions
              : [],
          });
          // Re-validate effective permissions and suspension status against backend
          refreshSession().finally(() => setIsLoading(false));
        } else {
          clearSession();
          setIsLoading(false);
        }
      } catch {
        clearSession();
        setIsLoading(false);
      }
    } else {
      setIsLoading(false);
    }

    const handleExpired = () => clearSession();
    window.addEventListener('sahyan_auth_expired', handleExpired);
    return () => window.removeEventListener('sahyan_auth_expired', handleExpired);
  }, [clearSession, refreshSession]);

  const login = async (email: string, password: string) => {
    const data = await adminApi.login(email, password);
    const adminUser: AdminUser = {
      id: data.user._id || data.user.id || '',
      name: data.user.name,
      email: data.user.email,
      phone: data.user.phone,
      role: data.user.role,
      accountStatus: data.user.accountStatus,
      lastLoginAt: data.user.lastLoginAt,
      effectivePermissions: data.effectivePermissions || [],
    };

    localStorage.setItem('sahyan_admin_token', data.token);
    localStorage.setItem('sahyan_admin_user', JSON.stringify(adminUser));
    setToken(data.token);
    setUser(adminUser);
  };

  const logout = async () => {
    try {
      await adminApi.logout();
    } catch {
      // Clear local session regardless of network failure
    } finally {
      clearSession();
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!token && !!user,
        isLoading,
        login,
        logout,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
