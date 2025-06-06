import { useEffect } from 'react';
import { useLocation } from 'wouter';
import { useAuth } from '@/hooks/use-auth';

interface RouteGuardProps {
  children: React.ReactNode;
  requireAuth?: boolean;
  requireRole?: 'photographer' | 'admin';
}

export function RouteGuard({ children, requireAuth = false, requireRole }: RouteGuardProps) {
  const [location, setLocation] = useLocation();
  const { isAuthenticated, user, loading } = useAuth();

  useEffect(() => {
    if (loading) return; // Wait for auth check to complete

    if (requireAuth && !isAuthenticated) {
      // Store the current path for redirect after login
      localStorage.setItem('authRedirectUrl', location);
      setLocation('/auth');
      return;
    }

    if (requireRole && user?.role !== requireRole && user?.role !== 'admin') {
      // Redirect to appropriate page based on user role
      if (user?.role === 'photographer') {
        setLocation('/dashboard');
      } else {
        setLocation('/events');
      }
      return;
    }
  }, [isAuthenticated, user, loading, location, requireAuth, requireRole, setLocation]);

  // Show loading or nothing while checking auth
  if (loading) {
    return <div className="flex items-center justify-center min-h-screen">
      <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
    </div>;
  }

  // Don't render children if redirecting
  if (requireAuth && !isAuthenticated) {
    return null;
  }

  if (requireRole && user?.role !== requireRole && user?.role !== 'admin') {
    return null;
  }

  return <>{children}</>;
}