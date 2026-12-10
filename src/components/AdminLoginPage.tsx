import { useState } from 'react';
import { ArrowLeft, ShieldCheck, AlertCircle, Lock, Cpu } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ThemeSwitcher } from './ThemeSwitcher';

interface AdminLoginPageProps {
  onNavigate: (path: string) => void;
}

const ADMIN_BANNER = '/src/assets/images/regenerated_image_1796867129800.png';

export function AdminLoginPage({ onNavigate }: AdminLoginPageProps) {
  const { signInAsAdmin, authLoading, authError, clearAuthError } = useAuth();
  const [imgLoaded, setImgLoaded] = useState(true);

  const handleLogin = async () => {
    clearAuthError();
    const ok = await signInAsAdmin();
    if (ok) {
      onNavigate('/admin');
    }
  };

  return (
    <div className="min-h-screen bg-rail text-white flex flex-col lg:flex-row">
      {/* Left Visual Column */}
      <div className="lg:w-1/2 relative min-h-[260px] lg:min-h-screen bg-rail border-b lg:border-b-0 lg:border-r border-rail-border overflow-hidden flex flex-col justify-between p-8 lg:p-12">
        <div className="relative z-10 flex items-center justify-between">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-2 text-sm text-white/75 hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to EIE LEARN</span>
          </button>
          <span className="font-mono text-xs text-highlight">Restricted Gateway</span>
        </div>

        <div className="relative z-10 my-8 rounded-xl overflow-hidden border border-rail-border bg-black/30 aspect-video">
          {imgLoaded ? (
            <img
              src={ADMIN_BANNER}
              alt="EIE LEARN Electrical and Information Engineering Learning Platform"
              referrerPolicy="no-referrer"
              onError={() => setImgLoaded(false)}
              className="w-full h-full object-contain"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-rail-hover text-white/40">
              <Cpu className="w-12 h-12" />
            </div>
          )}
        </div>

        <div className="relative z-10">
          <p className="text-xs font-medium text-highlight mb-2">
            EIE Department Administration
          </p>
          <h2 className="font-display text-2xl font-semibold text-white mb-2 text-balance">
            Academic Materials &amp; Curriculum Governance
          </h2>
          <p className="text-sm text-white/65 leading-relaxed max-w-md">
            Authorized departmental administrators can upload lecture notes, curate past
            examination banks, manage course codes, and govern student portal access.
          </p>
        </div>
      </div>

      {/* Right Authentication Form Column */}
      <div className="lg:w-1/2 flex flex-col justify-between p-8 lg:p-16 bg-canvas text-ink">
        <div className="flex justify-end">
          <ThemeSwitcher variant="compact" align="right" direction="down" />
        </div>

        <div className="w-full max-w-md mx-auto my-8">
          <div className="flex items-center gap-2 text-xs font-medium text-brand-ink mb-3">
            <ShieldCheck className="w-4 h-4" />
            <span>Administrator Authentication</span>
          </div>
          <h1 className="font-display text-3xl font-bold text-ink mb-2">
            Admin Portal Sign In
          </h1>
          <p className="text-sm text-ink-secondary leading-relaxed mb-8">
            Sign in with your authorized department Google account to access the EIE LEARN
            administrative console.
          </p>

          {authError && (
            <div
              role="alert"
              className="mb-6 p-4 rounded-lg bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800/80 text-red-800 dark:text-red-200 text-sm flex items-start gap-3"
            >
              <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold mb-1">Authorization Failed</p>
                <p className="text-xs leading-relaxed opacity-90">{authError}</p>
              </div>
            </div>
          )}

          <div className="bg-surface border border-line rounded-xl p-6 mb-6">
            <div className="flex items-start gap-3 mb-6">
              <Lock className="w-5 h-5 text-ink-muted shrink-0 mt-0.5" />
              <div className="text-xs text-ink-secondary leading-relaxed">
                <p className="font-semibold text-ink mb-1">Role-Protected Environment</p>
                <p>
                  Student accounts are automatically blocked from administrative routes and
                  write operations. All uploads and course edits are logged.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={authLoading}
              onClick={handleLogin}
              className="w-full inline-flex items-center justify-center gap-3 px-5 py-3 text-sm font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>
                {authLoading
                  ? 'Verifying Administrator...'
                  : 'Sign in with Google (Administrator)'}
              </span>
            </button>
          </div>

          <div className="flex items-center justify-between text-xs text-ink-muted pt-4 border-t border-line">
            <span>Looking for course notes?</span>
            <button
              type="button"
              onClick={() => {
                clearAuthError();
                onNavigate('/student/login');
              }}
              className="text-brand-ink hover:underline font-medium cursor-pointer"
            >
              Switch to Student Login
            </button>
          </div>
        </div>

        <div />
      </div>
    </div>
  );
}
