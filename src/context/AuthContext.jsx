import { createContext, useContext, useEffect, useState } from 'react';
import { adminApi } from '../api/adminApi';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('dcc_admin_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [token, setToken] = useState(() => localStorage.getItem('dcc_admin_token'));

  useEffect(() => {
    let active = true;
    const savedToken = localStorage.getItem('dcc_admin_token');
    if (savedToken) {
      adminApi
        .refreshSession()
        .then((res) => {
          if (!active) return;
          const refreshedUser = res?.data?.user;
          const refreshedToken = res?.data?.token;
          if (refreshedToken && refreshedUser?.role === 'admin') {
            localStorage.setItem('dcc_admin_token', refreshedToken);
            localStorage.setItem('dcc_admin_user', JSON.stringify(refreshedUser));
            setToken(refreshedToken);
            setUser(refreshedUser);
          }
        })
        .catch(() => {
          // Keep existing local session on transient network/server errors
        });
    }

    const handleCleared = () => {
      setToken(null);
      setUser(null);
    };
    const handleStorage = (e) => {
      if (e.key === 'dcc_admin_token' && !e.newValue) {
        setToken(null);
        setUser(null);
      }
    };

    window.addEventListener('dcc:admin-session-cleared', handleCleared);
    window.addEventListener('storage', handleStorage);
    return () => {
      active = false;
      window.removeEventListener('dcc:admin-session-cleared', handleCleared);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  async function login(mobile, password) {
    const res = await adminApi.login({ mobile, password });
    const { token: jwtToken, user: loggedInUser } = res.data;

    if (loggedInUser.role !== 'admin') {
      throw new Error('Access denied. Admin privileges are required.');
    }

    localStorage.setItem('dcc_admin_token', jwtToken);
    localStorage.setItem('dcc_admin_user', JSON.stringify(loggedInUser));
    setToken(jwtToken);
    setUser(loggedInUser);
    return loggedInUser;
  }

  function logout() {
    localStorage.removeItem('dcc_admin_token');
    localStorage.removeItem('dcc_admin_user');
    setToken(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, token, isAuthenticated: Boolean(token && user), login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
