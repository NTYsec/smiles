import React, { useState } from 'react';
import {
  ArrowLeft,
  GraduationCap,
  AlertCircle,
  BookOpen,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ThemeSwitcher } from './ThemeSwitcher';
import {
  ACADEMIC_LEVELS,
  FIELD_LIMITS,
  type AcademicLevel,
} from '../types';

interface StudentLoginPageProps {
  onNavigate: (path: string) => void;
}

const STUDENT_BANNER = '/src/assets/images/banner_student_study_1796866105154.jpg';

export function StudentLoginPage({ onNavigate }: StudentLoginPageProps) {
  const {
    signInAsStudent,
    authLoading,
    authError,
    clearAuthError,
    needsStudentOnboarding,
    firebaseUser,
    completeStudentOnboarding,
    logout,
  } = useAuth();

  const [imgLoaded, setImgLoaded] = useState(true);
  const [displayName, setDisplayName] = useState(
    firebaseUser?.displayName || ''
  );
  const [studentId, setStudentId] = useState('');
  const [level, setLevel] = useState<AcademicLevel>('300 Level');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    clearAuthError();
    const ok = await signInAsStudent();
    if (ok) {
      // If onboarding is not required, navigate to student dashboard
      // Otherwise the onboarding form renders right in this view
    }
  };

  const handleOnboardingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanName = (displayName || firebaseUser?.displayName || '').trim();
    const cleanMatric = studentId.trim();

    if (cleanName.length < 2) {
      setFormError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (cleanMatric.length < 3) {
      setFormError('Please enter your student matriculation or ID number.');
      return;
    }

    setSaving(true);
    try {
      await completeStudentOnboarding({
        displayName: cleanName.slice(0, FIELD_LIMITS.displayNameMax),
        studentId: cleanMatric.slice(0, FIELD_LIMITS.studentIdMax),
        level,
      });
      onNavigate('/student');
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to save student profile.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col lg:flex-row">
      {/* Left Editorial Visual Column */}
      <div className="lg:w-1/2 bg-surface border-b lg:border-b-0 lg:border-r border-line p-8 lg:p-12 flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-2 text-sm text-ink-secondary hover:text-ink transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to EIE LEARN</span>
          </button>
          <span className="font-mono text-xs text-brand-ink">Student Gateway</span>
        </div>

        <div className="my-8 rounded-xl overflow-hidden border border-line bg-surface-alt aspect-video">
          {imgLoaded ? (
            <img
              src={STUDENT_BANNER}
              alt="Electrical and Information Engineering students studying schematic diagrams"
              referrerPolicy="no-referrer"
              onError={() => setImgLoaded(false)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-surface-alt text-ink-muted">
              <BookOpen className="w-12 h-12" />
            </div>
          )}
        </div>

        <div>
          <p className="text-xs font-medium text-brand-ink mb-2">
            Department of Electrical &amp; Information Engineering
          </p>
          <h2 className="font-display text-2xl font-semibold text-ink mb-2 text-balance">
            Direct Access to Course Notes &amp; Exam Archives
          </h2>
          <p className="text-sm text-ink-secondary leading-relaxed max-w-md">
            Sign in to download verified lecture notes, past examination questions,
            mid-semester tests, tutorials, and official departmental notices.
          </p>
        </div>
      </div>

      {/* Right Student Login / Onboarding Column */}
      <div className="lg:w-1/2 flex flex-col justify-between p-8 lg:p-16">
        <div className="flex justify-end">
          <ThemeSwitcher variant="compact" align="right" direction="down" />
        </div>

        <div className="w-full max-w-md mx-auto my-8">
          {needsStudentOnboarding && firebaseUser ? (
            <form
              onSubmit={handleOnboardingSubmit}
              className="bg-surface border border-line rounded-xl p-7"
            >
              <div className="flex items-center gap-2 text-xs font-medium text-brand-ink mb-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>Complete Student Registration</span>
              </div>
              <h1 className="font-display text-2xl font-bold text-ink mb-1">
                Academic Profile Details
              </h1>
              <p className="text-sm text-ink-secondary mb-6">
                Signed in as {firebaseUser.email}. Confirm your departmental details to
                personalize your course feed.
              </p>

              {formError && (
                <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.displayNameMax}
                    value={displayName || firebaseUser.displayName || ''}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Amina Yusuf"
                    className="w-full px-3.5 py-2.5 text-sm bg-surface text-ink border border-line-strong rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Student ID / Matriculation Number
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.studentIdMax}
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    placeholder="e.g. EIE/2023/0412"
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-surface text-ink border border-line-strong rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Academic Level
                  </label>
                  <select
                    value={level}
                    onChange={(e) => setLevel(e.target.value as AcademicLevel)}
                    className="w-full px-3.5 py-2.5 text-sm bg-surface text-ink border border-line-strong rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
                  >
                    {ACADEMIC_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-6 flex items-center gap-3">
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 px-4 py-2.5 text-sm font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {saving ? 'Saving Profile...' : 'Enter Student Dashboard'}
                </button>
                <button
                  type="button"
                  onClick={() => logout()}
                  className="px-4 py-2.5 text-sm font-medium text-ink-secondary border border-line-strong rounded-lg hover:bg-surface-hover transition-colors cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-brand-ink mb-3">
                <GraduationCap className="w-4 h-4" />
                <span>Student Portal Authentication</span>
              </div>
              <h1 className="font-display text-3xl font-bold text-ink mb-2">
                Student Sign In
              </h1>
              <p className="text-sm text-ink-secondary leading-relaxed mb-8">
                Log in with your Google student account to access your courses, lecture
                notes, past examination questions, and study resources.
              </p>

              {authError && (
                <div
                  role="alert"
                  className="mb-6 p-4 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 text-sm flex items-start gap-3"
                >
                  <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                  <p className="text-xs leading-relaxed">{authError}</p>
                </div>
              )}

              <div className="bg-surface border border-line rounded-xl p-6 mb-6">
                <p className="text-xs text-ink-muted mb-5 leading-relaxed">
                  Student accounts have read and download access to all published EIE
                  academic materials, courses, and announcements.
                </p>
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={handleGoogleSignIn}
                  className="w-full inline-flex items-center justify-center gap-3 px-5 py-3 text-sm font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <GraduationCap className="w-4 h-4" />
                  <span>
                    {authLoading
                      ? 'Signing in...'
                      : 'Sign in with Google (Student)'}
                  </span>
                </button>
              </div>

              <div className="flex items-center justify-between text-xs text-ink-muted pt-4 border-t border-line">
                <span>Department Administrator?</span>
                <button
                  type="button"
                  onClick={() => {
                    clearAuthError();
                    onNavigate('/admin/login');
                  }}
                  className="text-ink hover:underline font-medium cursor-pointer"
                >
                  Switch to Admin Login
                </button>
              </div>
            </div>
          )}
        </div>

        <div />
      </div>
    </div>
  );
}
