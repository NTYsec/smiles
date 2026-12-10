import { useCallback, useEffect, useState } from 'react';
import { Loader2, ShieldAlert } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PortalLanding } from './components/PortalLanding';
import { AdminLoginPage } from './components/AdminLoginPage';
import { StudentLoginPage } from './components/StudentLoginPage';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { StudentDashboard } from './components/student/StudentDashboard';

function normalizePath(rawPath: string): string {
  const clean = rawPath.split('?')[0].replace(/\/+$/, '');
  return clean || '/';
}

function AppRouter() {
  const {
    authReady,
    firebaseUser,
    isAuthorizedAdmin,
    portalMode,
    needsStudentOnboarding,
  } = useAuth();

  const [currentPath, setCurrentPath] = useState<string>(() =>
    normalizePath(window.location.pathname)
  );

  const navigate = useCallback((nextPath: string) => {
    const normalized = normalizePath(nextPath);
    if (window.location.pathname !== normalized) {
      window.history.pushState({}, '', normalized);
    }
    setCurrentPath(normalized);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(normalizePath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Automatic post-auth routing when visiting login pages while signed in
  useEffect(() => {
    if (!authReady) return;
    if (
      currentPath === '/admin/login' &&
      firebaseUser &&
      portalMode === 'admin' &&
      isAuthorizedAdmin
    ) {
      navigate('/admin');
    } else if (
      currentPath === '/student/login' &&
      firebaseUser &&
      portalMode === 'student' &&
      !needsStudentOnboarding
    ) {
      navigate('/student');
    }
  }, [
    authReady,
    currentPath,
    firebaseUser,
    portalMode,
    isAuthorizedAdmin,
    needsStudentOnboarding,
    navigate,
  ]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm text-ink-secondary">
          <Loader2 className="w-5 h-5 animate-spin text-brand-ink" />
          <span>Initializing EIE LEARN...</span>
        </div>
      </div>
    );
  }

  // Dedicated Admin Login Page
  if (currentPath === '/admin/login') {
    return <AdminLoginPage onNavigate={navigate} />;
  }

  // Dedicated Student Login Page
  if (currentPath === '/student/login') {
    return <StudentLoginPage onNavigate={navigate} />;
  }

  // Protected Admin Routes: strictly protect from student or unauthenticated access
  if (currentPath === '/admin' || currentPath.startsWith('/admin/')) {
    if (!firebaseUser) {
      return <AdminLoginPage onNavigate={navigate} />;
    }
    if (!isAuthorizedAdmin || portalMode !== 'admin') {
      return (
        <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-surface border border-line rounded-xl p-8 text-center">
            <ShieldAlert className="w-10 h-10 text-red-600 dark:text-red-400 mx-auto mb-4" />
            <h1 className="font-display text-2xl font-bold text-ink mb-2">
              403 — Restricted Administrator Area
            </h1>
            <p className="text-sm text-ink-secondary leading-relaxed mb-6">
              Students are not permitted to access the EIE LEARN Administrative
              Dashboard. Use the Student Portal to browse courses and materials.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/student')}
                className="px-4 py-2 text-sm font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover cursor-pointer"
              >
                Go to Student Dashboard
              </button>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="px-4 py-2 text-sm font-medium text-ink-secondary border border-line-strong rounded-lg hover:bg-surface-hover cursor-pointer"
              >
                Portal Home
              </button>
            </div>
          </div>
        </div>
      );
    }
    return <AdminDashboard onNavigate={navigate} />;
  }

  // Protected Student Routes
  if (currentPath === '/student' || currentPath.startsWith('/student/')) {
    if (!firebaseUser || needsStudentOnboarding) {
      return <StudentLoginPage onNavigate={navigate} />;
    }
    return <StudentDashboard onNavigate={navigate} />;
  }

  // Default Landing / Portal Gateway
  return <PortalLanding onNavigate={navigate} />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <AppRouter />
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
