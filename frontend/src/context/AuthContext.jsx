import { createContext, useContext, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import client, { clearStoredToken, errMsg, setStoredToken } from '../api/client';

const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    client
      .get('/auth/me')
      .then((res) => {
        setUser(res.data?.data?.user || null);
      })
      .catch(() => {
        clearStoredToken();
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (email, password, remember = true) => {
    try {
      const res = await client.post('/auth/login', { email, password });
      const { user: loggedInUser, token } = res.data?.data || {};
      setStoredToken(token, remember);
      setUser(loggedInUser);
      toast.success(res.data?.message || `Welcome back, ${loggedInUser?.name?.split(' ')[0] || ''}!`);
      return loggedInUser;
    } catch (error) {
      toast.error(errMsg(error));
      throw error;
    }
  };

  const register = async ({ name, email, password, confirmPassword }) => {
    try {
      const res = await client.post('/auth/register', {
        name,
        email,
        password,
        confirmPassword,
      });
      const { user: registeredUser, token } = res.data?.data || {};
      setStoredToken(token, true);
      setUser(registeredUser);
      toast.success(res.data?.message || 'Account created successfully');
      return registeredUser;
    } catch (error) {
      toast.error(errMsg(error));
      throw error;
    }
  };

  const logout = async () => {
    try {
      await client.post('/auth/logout');
    } catch {
      // Clear local session state even if request fails
    } finally {
      clearStoredToken();
      setUser(null);
      toast.info('Logged out');
    }
  };

  return (
    <AuthContext.Provider value={{ user, setUser, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
