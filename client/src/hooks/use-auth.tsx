import * as React from 'react';
const { createContext, useContext } = React;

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

const mockUser: User = {
  id: 2,
  email: 'dana@nomadsky.online',
  role: 'admin',
  firstName: 'Dana',
  lastName: 'Admin'
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Hardcoded values - no hooks at all to test if hooks are the issue
  const value: AuthContextType = {
    user: mockUser,
    login: async () => mockUser,
    register: async () => mockUser,
    logout: async () => {},
    loading: false,
    isAuthenticated: true,
    isPhotographer: true,
    isAdmin: true,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}