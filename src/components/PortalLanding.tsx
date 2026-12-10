import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  FileText,
  GraduationCap,
  ShieldCheck,
  Bell,
  Layers,
} from 'lucide-react';
import { ThemeSwitcher } from './ThemeSwitcher';

interface PortalLandingProps {
  onNavigate: (path: string) => void;
}

const HERO_IMG = '/src/assets/images/regenerated_image_1796866981207.png';

export function PortalLanding({ onNavigate }: PortalLandingProps) {
  const [heroLoaded, setHeroLoaded] = useState(true);

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      {/* Three-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-surface/95 backdrop-blur border-b border-line">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="font-display text-lg font-bold tracking-tight text-ink whitespace-nowrap shrink-0 cursor-pointer"
          >
            EIE LEARN
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-ink-secondary">
            <a
              href="#overview"
              className="hover:text-ink hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Overview
            </a>
            <a
              href="#portals"
              className="hover:text-ink hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Portals
            </a>
            <button
              type="button"
              onClick={() => onNavigate('/admin/login')}
              className="hover:text-ink hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Admin Sign In
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('/student/login')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-brand rounded-lg hover:bg-brand-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Student Portal
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Split Section */}
        <section id="overview" className="bg-surface border-b border-line">
          <div className="max-w-7xl mx-auto px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-medium tracking-wide text-brand-ink mb-3">
                Department of Electrical &amp; Information Engineering
              </p>
              <h1 className="font-display text-4xl lg:text-5xl font-bold tracking-tight text-ink leading-[1.1] text-balance mb-5">
                Academic Learning &amp; Examination Archive
              </h1>
              <p className="text-base text-ink-secondary leading-relaxed max-w-xl mb-8">
                Centralized repository for EIE lecture notes, past examination papers,
                mid-semester assessments, worked tutorials, and official departmental notices
                across 100 through 500 academic levels.
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('/student/login')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <GraduationCap className="w-4 h-4" />
                  Student Login
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/admin/login')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-ink bg-surface border border-line-strong rounded-lg hover:bg-surface-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-brand-ink" />
                  Admin Login
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 min-h-[280px] lg:min-h-[380px]">
              <div className="relative h-full w-full rounded-xl overflow-hidden border border-line bg-rail">
                {heroLoaded ? (
                  <img
                    src={HERO_IMG}
                    alt="Electrical and Information Engineering laboratory with digital oscilloscopes and students"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroLoaded(false)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-white/80 bg-rail">
                    <Layers className="w-10 h-10 mb-3 text-highlight" />
                    <p className="font-display text-lg font-semibold">
                      EIE Engineering Laboratory
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Full-width 4-column structural overview strip */}
          <div className="border-t border-line bg-surface-alt/70">
            <div className="max-w-7xl mx-auto px-6 py-6 grid grid-cols-2 lg:grid-cols-4 gap-6">
              <div>
                <p className="text-xs text-ink-muted mb-1">Academic Levels</p>
                <p className="font-mono text-xl font-semibold text-ink tabular-nums">
                  100L – 500L
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-muted mb-1">Resource Categories</p>
                <p className="font-mono text-xl font-semibold text-ink tabular-nums">
                  6 Structured
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-muted mb-1">Document Formats</p>
                <p className="font-mono text-xl font-semibold text-ink tabular-nums">
                  PDF / DOC / DOCX
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-muted mb-1">Role Access Control</p>
                <p className="font-mono text-xl font-semibold text-ink tabular-nums">
                  Admin &amp; Student
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Dedicated Portals Section */}
        <section id="portals" className="max-w-7xl mx-auto px-6 py-14 space-y-8">
          <ThemeSwitcher variant="inline" />

          <div>
            <h2 className="font-display text-2xl font-bold text-ink mb-2">
              Role-Separated Platform Portals
            </h2>
            <p className="text-sm text-ink-secondary max-w-2xl">
              Select the dedicated authentication gateway corresponding to your academic role.
              Administrative routes and material controls are strictly isolated from student access.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-surface border border-line rounded-xl p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs font-medium text-brand-ink mb-3">
                  <GraduationCap className="w-4 h-4" />
                  <span>Student Experience</span>
                  <span aria-hidden="true">·</span>
                  <span>Read &amp; Download</span>
                </div>
                <h3 className="font-display text-xl font-semibold text-ink mb-2">
                  Student Learning Dashboard
                </h3>
                <p className="text-sm text-ink-secondary leading-relaxed mb-5">
                  Browse lecture notes, past examination papers organized by year and level,
                  mid-semester questions, study guides, and departmental announcements.
                </p>
                <ul className="space-y-2 text-sm text-ink-secondary mb-6">
                  <li className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-ink-muted shrink-0" />
                    <span>Course-by-course notes and tutorial packets</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-ink-muted shrink-0" />
                    <span>Past &amp; mid-semester exam archives with instant preview</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-ink-muted shrink-0" />
                    <span>Examination timetable updates and lab notices</span>
                  </li>
                </ul>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/student/login')}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover transition-colors whitespace-nowrap cursor-pointer"
              >
                Go to Student Login
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-rail border border-rail-border rounded-xl p-7 text-white flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs font-medium text-highlight mb-3">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Faculty &amp; Staff</span>
                  <span aria-hidden="true">·</span>
                  <span>Full Governance</span>
                </div>
                <h3 className="font-display text-xl font-semibold text-white mb-2">
                  Administrative Control Console
                </h3>
                <p className="text-sm text-white/75 leading-relaxed mb-5">
                  Upload and replace academic documents, manage course codes, control student
                  account access, and publish official departmental announcements.
                </p>
                <ul className="space-y-2 text-sm text-white/80 mb-6">
                  <li className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-white/50 shrink-0" />
                    <span>Upload, edit, replace, publish, or archive materials</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-white/50 shrink-0" />
                    <span>Manage EIE course catalog and academic levels</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-white/50 shrink-0" />
                    <span>Student enrollment oversight and access control</span>
                  </li>
                </ul>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/admin/login')}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-900 bg-white rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap cursor-pointer"
              >
                Go to Admin Login
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-surface">
        <div className="max-w-7xl mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-ink-muted">
          <span>EIE LEARN · Department of Electrical &amp; Information Engineering</span>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => onNavigate('/student/login')}
              className="hover:text-ink transition-colors cursor-pointer"
            >
              Student Login
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/admin/login')}
              className="hover:text-ink transition-colors cursor-pointer"
            >
              Admin Login
            </button>
            <ThemeSwitcher variant="compact" align="right" direction="up" />
          </div>
        </div>
      </footer>
    </div>
  );
}
