import React, { createContext, useContext, useState, useEffect } from 'react';
import { loginApi, getMeApi, logoutApi } from '../features/auth/api/authApi.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem('blc_access_token'));
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function initAuth() {
      const savedToken = localStorage.getItem('blc_access_token');
      if (savedToken) {
        try {
          const currentUser = await getMeApi();
          setUser(currentUser);
        } catch {
          localStorage.removeItem('blc_access_token');
          setToken(null);
          setUser(null);
        }
      }
      setIsLoading(false);
    }

    initAuth();
  }, []);

  const login = async ({ email, password }) => {
    const data = await loginApi({ email, password });
    setUser(data.user);
    setToken(data.token);
    if (data.token) {
      localStorage.setItem('blc_access_token', data.token);
    }
    return data;
  };

  const logout = async () => {
    try {
      await logoutApi();
    } catch {
      // Ignore network errors on logout
    } finally {
      localStorage.removeItem('blc_access_token');
      setUser(null);
      setToken(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user,
        isLoading,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
