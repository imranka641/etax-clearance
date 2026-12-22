import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../services/api';
import { getToken, getUser, removeToken, removeUser, setToken, setUser } from '../utils/auth';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUserState] = useState(() => getUser());
  const [token, setTokenState] = useState(() => getToken());
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [loading, setLoading] = useState(Boolean(getToken()));

  const refreshSession = useCallback(async () => {
    const activeToken = getToken();
    if (!activeToken) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.get('/auth/me');
      if (res.data?.user) {
        setUser(res.data.user);
        setUserState(res.data.user);
        setUnreadNotifications(res.data.unread_notifications || 0);
      }
    } catch (err) {
      if (err.response?.status === 401) {
        removeToken();
        removeUser();
        setTokenState(null);
        setUserState(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const loginSession = (newToken, newUser) => {
    setToken(newToken);
    setUser(newUser);
    setTokenState(newToken);
    setUserState(newUser);
    refreshSession();
  };

  const logoutSession = () => {
    removeToken();
    removeUser();
    setTokenState(null);
    setUserState(null);
    setUnreadNotifications(0);
  };

  const permissions = user?.permissions || [];
  const effectiveRole = user?.effective_role || (user?.is_super_admin ? 'super_admin' : user?.role);

  const hasPermission = (perm) => {
    if (!user) return false;
    if (user.is_super_admin || effectiveRole === 'super_admin') return true;
    return permissions.includes(perm);
  };

  const hasAnyPermission = (...perms) => perms.some((p) => hasPermission(p));

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        effectiveRole,
        permissions,
        unreadNotifications,
        setUnreadNotifications,
        hasPermission,
        hasAnyPermission,
        refreshSession,
        loginSession,
        logoutSession
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
