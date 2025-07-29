import * as React from 'react';

interface User {
  id: number;
  email: string;
  role: string;
  firstName?: string;
  lastName?: string;
}

interface AuthContextType {
  user: User | null;
  login: (email: string, password: string) => Promise<User>;
  register: (userData: any) => Promise<User>;
  logout: () => Promise<void>;
  loading: boolean;
  isAuthenticated: boolean;
  isPhotographer: boolean;
  isAdmin: boolean;
}

const AuthContext = React.createContext<AuthContextType | undefined>(undefined);

// Hardcoded admin user for testing
const mockAdminUser: User = {
  id: 2,
  email: 'dana@nomadsky.online',
  role: 'admin',
  firstName: 'Dana',
  lastName: 'Admin'
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const contextValue = React.useMemo<AuthContextType>(() => ({
    user: mockAdminUser,
    login: async () => Promise.resolve(mockAdminUser),
    register: async () => Promise.resolve(mockAdminUser),
    logout: async () => Promise.resolve(),
    loading: false,
    isAuthenticated: true,
    isPhotographer: true,
    isAdmin: true,
  }), []);

  return React.createElement(AuthContext.Provider, { value: contextValue }, children);
};

export const useAuth = (): AuthContextType => {
  const context = React.useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};