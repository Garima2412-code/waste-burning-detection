import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  fetchCurrentUser,
  getStoredToken,
  loginUser,
  logoutUser,
  registerUser,
  setStoredToken,
  setUnauthorizedHandler,
} from '../services/api';

const AuthContext = createContext(null);

export const ROLE_HOME_PATHS = {
  admin: '/admin/dashboard',
  operator: '/operator/dashboard',
  officer: '/officer/dashboard',
};

export const ROLE_LABELS = {
  admin: 'Administrator',
  operator: 'Field Operator',
  officer: 'Municipal Officer',
};

export function getHomePathForRole(role) {
  return ROLE_HOME_PATHS[String(role || '').toLowerCase()] || '/login';
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getStoredToken());
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(getStoredToken()));
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState('');

  const clearSession = useCallback((notice = '') => {
    setStoredToken(null);
    setToken(null);
    setUser(null);
    if (notice) {
      setSessionExpiredNotice(notice);
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler((msg) => {
      clearSession(msg || 'Your session expired. Please sign in again.');
    });
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  // Verify persisted token against GET /auth/me on initial mount.
  useEffect(() => {
    let active = true;
    const initialToken = getStoredToken();
    if (!initialToken) {
      setLoading(false);
      return undefined;
    }

    fetchCurrentUser()
      .then((profile) => {
        if (!active) return;
        setUser(profile);
        setToken(initialToken);
      })
      .catch(() => {
        if (!active) return;
        clearSession('Your previous session expired. Please sign in again.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [clearSession]);

  const applyAuthPayload = useCallback((payload) => {
    setStoredToken(payload.access_token);
    setToken(payload.access_token);
    setUser(payload.user);
    setSessionExpiredNotice('');
    return payload.user;
  }, []);

  const login = useCallback(
    async ({ email, password }) => {
      const data = await loginUser({ email, password });
      return applyAuthPayload(data);
    },
    [applyAuthPayload]
  );

  const register = useCallback(
    async ({ name, email, password, role }) => {
      const data = await registerUser({ name, email, password, role });
      return applyAuthPayload(data);
    },
    [applyAuthPayload]
  );

  const logout = useCallback(async () => {
    try {
      if (getStoredToken()) {
        await logoutUser();
      }
    } catch {
      // Clear local session even if the backend token already expired
    } finally {
      clearSession('');
    }
  }, [clearSession]);

  const refreshUser = useCallback(async () => {
    if (!getStoredToken()) return null;
    const profile = await fetchCurrentUser();
    setUser(profile);
    return profile;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(user && token),
        sessionExpiredNotice,
        clearSessionNotice: () => setSessionExpiredNotice(''),
        login,
        register,
        logout,
        refreshUser,
        homePath: user ? getHomePathForRole(user.role) : '/login',
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
