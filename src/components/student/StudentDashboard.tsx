import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  BookOpen,
  FileText,
  FileQuestion,
  ClipboardCheck,
  FolderKanban,
  Bell,
  Search,
  Eye,
  Download,
  LogOut,
  User,
  Pin,
  ArrowRight,
  Loader2,
  ShieldAlert,
  Menu,
  X,
  CheckCircle2,
} from 'lucide-react';
import {
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import { OperationType, handleFirestoreError } from '../../lib/firestoreErrors';
import {
  ACADEMIC_LEVELS,
  FIELD_LIMITS,
  SEMESTERS,
  formatBytes,
  formatDateTime,
  formatTimestamp,
  type AcademicLevel,
  type Announcement,
  type Course,
  type LearningMaterial,
  type Semester,
} from '../../types';
import { DocumentViewerModal } from '../DocumentViewerModal';
import { ThemeSwitcher } from '../ThemeSwitcher';

type StudentSection =
  | 'overview'
  | 'lecture-notes'
  | 'past-questions'
  | 'mid-semester'
  | 'courses'
  | 'study-resources'
  | 'announcements';

interface StudentDashboardProps {
  onNavigate: (path: string) => void;
}

export function StudentDashboard({ onNavigate }: StudentDashboardProps) {
  const {
    authReady,
    firebaseUser,
    profile,
    updateStudentProfile,
    logout,
    getIdToken,
  } = useAuth();

  const [section, setSection] = useState<StudentSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [courses, setCourses] = useState<Course[]>([]);
  const [materials, setMaterials] = useState<LearningMaterial[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<'All' | AcademicLevel>('All');
  const [semesterFilter, setSemesterFilter] = useState<'All' | Semester>('All');
  const [courseFilter, setCourseFilter] = useState<string>('All');
  const [yearFilter, setYearFilter] = useState<string>('All');
  const [resourceSubFilter, setResourceSubFilter] = useState<
    'All' | 'Assignments' | 'Tutorials and Study Guides' | 'Other Learning Resources'
  >('All');

  // Selected course detail drawer/filter
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);

  // Document viewer modal
  const [previewMaterial, setPreviewMaterial] = useState<LearningMaterial | null>(
    null
  );

  // Profile Edit Modal
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editStudentId, setEditStudentId] = useState('');
  const [editLevel, setEditLevel] = useState<AcademicLevel>('300 Level');
  const [savingProfile, setSavingProfile] = useState(false);

  const fetchStudentData = useCallback(async () => {
    setLoading(true);
    try {
      const [coursesSnap, materialsSnap, annSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, 'courses'),
            where('status', '==', 'active'),
            limit(100)
          )
        ).catch((err) => handleFirestoreError(err, OperationType.LIST, 'courses')),
        getDocs(
          query(
            collection(db, 'materials'),
            where('isPublished', '==', true),
            orderBy('createdAt', 'desc'),
            limit(150)
          )
        ).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, 'materials')
        ),
        getDocs(
          query(
            collection(db, 'announcements'),
            where('isPublished', '==', true),
            orderBy('createdAt', 'desc'),
            limit(60)
          )
        ).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, 'announcements')
        ),
      ]);

      setCourses(
        coursesSnap.docs
          .map((d) => ({ id: d.id, ...d.data() } as Course))
          .sort((a, b) => a.code.localeCompare(b.code))
      );
      setMaterials(
        materialsSnap.docs.map(
          (d) => ({ id: d.id, ...d.data() } as LearningMaterial)
        )
      );
      const sortedAnns = annSnap.docs
        .map((d) => ({ id: d.id, ...d.data() } as Announcement))
        .sort((a, b) => Number(b.isPinned) - Number(a.isPinned));
      setAnnouncements(sortedAnns);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    if (profile?.status === 'suspended') {
      setLoading(false);
      return;
    }
    fetchStudentData();
  }, [authReady, firebaseUser, profile?.status, fetchStudentData]);

  const handleDirectDownload = async (m: LearningMaterial) => {
    const token = await getIdToken();
    if (!token) return;
    const url = `/api/files/${encodeURIComponent(
      m.fileId
    )}?download=1&token=${encodeURIComponent(token)}&name=${encodeURIComponent(
      m.fileName
    )}`;
    const link = document.createElement('a');
    link.href = url;
    link.download = m.fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const resetFiltersForSection = (nextSection: StudentSection) => {
    setSection(nextSection);
    setSearchQuery('');
    setCourseFilter('All');
    setYearFilter('All');
    setSemesterFilter('All');
    setLevelFilter('All');
    setResourceSubFilter('All');
    if (nextSection !== 'courses') {
      setSelectedCourseId(null);
    }
    setMobileMenuOpen(false);
  };

  const availableExamYears = useMemo(() => {
    const years = new Set<string>();
    for (const m of materials) {
      if (m.examYear && m.examYear.trim()) {
        years.add(m.examYear.trim());
      }
    }
    return Array.from(years).sort().reverse();
  }, [materials]);

  const filteredSectionMaterials = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return materials.filter((m) => {
      if (section === 'lecture-notes' && m.category !== 'Lecture Notes') {
        return false;
      }
      if (
        section === 'past-questions' &&
        m.category !== 'Past Examination Questions'
      ) {
        return false;
      }
      if (
        section === 'mid-semester' &&
        m.category !== 'Mid-Semester Examination Questions'
      ) {
        return false;
      }
      if (section === 'study-resources') {
        const studyCats = [
          'Assignments',
          'Tutorials and Study Guides',
          'Other Learning Resources',
        ];
        if (!studyCats.includes(m.category)) return false;
        if (resourceSubFilter !== 'All' && m.category !== resourceSubFilter) {
          return false;
        }
      }

      if (levelFilter !== 'All' && m.level !== levelFilter) return false;
      if (semesterFilter !== 'All' && m.semester !== semesterFilter) return false;
      if (courseFilter !== 'All' && m.courseId !== courseFilter) return false;
      if (yearFilter !== 'All' && m.examYear !== yearFilter) return false;

      if (q) {
        const hay =
          `${m.title} ${m.description} ${m.courseCode} ${m.courseTitle} ${m.category} ${m.examYear} ${m.fileName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    materials,
    section,
    resourceSubFilter,
    levelFilter,
    semesterFilter,
    courseFilter,
    yearFilter,
    searchQuery,
  ]);

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return courses.filter((c) => {
      if (levelFilter !== 'All' && c.level !== levelFilter) return false;
      if (semesterFilter !== 'All' && c.semester !== semesterFilter) return false;
      if (q) {
        const hay = `${c.code} ${c.title} ${c.instructor} ${c.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [courses, levelFilter, semesterFilter, searchQuery]);

  const openProfileEditor = () => {
    if (!profile) return;
    setEditName(profile.displayName);
    setEditStudentId(profile.studentId);
    setEditLevel(
      profile.level === 'Staff' ? '300 Level' : profile.level
    );
    setProfileModalOpen(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateStudentProfile({
        displayName: editName,
        studentId: editStudentId,
        level: editLevel,
      });
      setProfileModalOpen(false);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    onNavigate('/');
  };

  if (profile?.status === 'suspended') {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-surface border border-line rounded-xl p-8 text-center">
          <ShieldAlert className="w-10 h-10 text-red-600 dark:text-red-400 mx-auto mb-4" />
          <h1 className="font-display text-2xl font-bold text-ink mb-2">
            Account Access Suspended
          </h1>
          <p className="text-sm text-ink-secondary leading-relaxed mb-6">
            Your EIE LEARN student account ({profile.email}) is currently suspended by
            the department administrator. Please contact the EIE department office for
            reactivation.
          </p>
          <button
            type="button"
            onClick={handleSignOut}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const navItems: Array<{
    id: StudentSection;
    label: string;
    icon: typeof LayoutDashboard;
  }> = [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'lecture-notes', label: 'Lecture Notes', icon: FileText },
    { id: 'past-questions', label: 'Past Questions', icon: FileQuestion },
    { id: 'mid-semester', label: 'Mid-Semester', icon: ClipboardCheck },
    { id: 'courses', label: 'Courses', icon: BookOpen },
    { id: 'study-resources', label: 'Study Resources', icon: FolderKanban },
    { id: 'announcements', label: 'Announcements', icon: Bell },
  ];

  const renderMaterialRow = (m: LearningMaterial) => (
    <div
      key={m.id}
      className="bg-surface border border-line rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-line-strong transition-colors"
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted mb-1.5">
          <span className="font-mono font-semibold text-brand-ink">
            {m.courseCode}
          </span>
          <span aria-hidden="true">·</span>
          <span>{m.category}</span>
          <span aria-hidden="true">·</span>
          <span>{m.level}</span>
          <span aria-hidden="true">·</span>
          <span>{m.semester}</span>
          {m.examYear && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums font-medium text-ink-secondary">
                Session {m.examYear}
              </span>
            </>
          )}
        </div>
        <h3 className="font-display text-base font-semibold text-ink mb-1">
          {m.title}
        </h3>
        <p className="text-sm text-ink-secondary line-clamp-2 leading-relaxed">
          {m.description}
        </p>
        <p className="text-xs text-ink-muted font-mono tabular-nums mt-2">
          {m.fileExtension.toUpperCase()} · {formatBytes(m.fileSizeBytes)} · Uploaded{' '}
          {formatTimestamp(m.createdAt)}
        </p>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => setPreviewMaterial(m)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-ink bg-surface border border-line-strong rounded-lg hover:bg-surface-hover transition-colors cursor-pointer whitespace-nowrap"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>View</span>
        </button>
        <button
          type="button"
          onClick={() => handleDirectDownload(m)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover transition-colors cursor-pointer whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Download</span>
        </button>
      </div>
    </div>
  );

  const renderSearchFilterToolbar = (options?: {
    showYearFilter?: boolean;
    showStudySubFilter?: boolean;
  }) => (
    <div className="bg-surface border border-line rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
      <div className="lg:col-span-2 relative">
        <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search notes, course codes, topics, exam years..."
          className="w-full pl-9 pr-3 py-2 text-sm bg-surface-alt text-ink border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
        />
      </div>

      <select
        aria-label="Filter by course"
        value={courseFilter}
        onChange={(e) => setCourseFilter(e.target.value)}
        className="px-3 py-2 text-sm bg-surface-alt text-ink border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
      >
        <option value="All">All Courses</option>
        {courses.map((c) => (
          <option key={c.id} value={c.id}>
            {c.code} — {c.title}
          </option>
        ))}
      </select>

      <select
        aria-label="Filter by academic level"
        value={levelFilter}
        onChange={(e) => setLevelFilter(e.target.value as 'All' | AcademicLevel)}
        className="px-3 py-2 text-sm bg-surface-alt text-ink border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
      >
        <option value="All">All Levels</option>
        {ACADEMIC_LEVELS.map((l) => (
          <option key={l} value={l}>
            {l}
          </option>
        ))}
      </select>

      {options?.showYearFilter ? (
        <select
          aria-label="Filter by examination year"
          value={yearFilter}
          onChange={(e) => setYearFilter(e.target.value)}
          className="px-3 py-2 text-sm bg-surface-alt text-ink border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
        >
          <option value="All">All Exam Years</option>
          {availableExamYears.map((yr) => (
            <option key={yr} value={yr}>
              {yr}
            </option>
          ))}
        </select>
      ) : options?.showStudySubFilter ? (
        <select
          aria-label="Filter by study resource type"
          value={resourceSubFilter}
          onChange={(e) =>
            setResourceSubFilter(
              e.target.value as
                | 'All'
                | 'Assignments'
                | 'Tutorials and Study Guides'
                | 'Other Learning Resources'
            )
          }
          className="px-3 py-2 text-sm bg-surface-alt text-ink border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
        >
          <option value="All">All Resource Types</option>
          <option value="Assignments">Assignments</option>
          <option value="Tutorials and Study Guides">
            Tutorials &amp; Study Guides
          </option>
          <option value="Other Learning Resources">Other Resources</option>
        </select>
      ) : (
        <select
          aria-label="Filter by semester"
          value={semesterFilter}
          onChange={(e) => setSemesterFilter(e.target.value as 'All' | Semester)}
          className="px-3 py-2 text-sm bg-surface-alt text-ink border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
        >
          <option value="All">All Semesters</option>
          {SEMESTERS.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      )}
    </div>
  );

  const selectedCourse = courses.find((c) => c.id === selectedCourseId) || null;
  const selectedCourseMaterials = selectedCourse
    ? materials.filter((m) => m.courseId === selectedCourse.id)
    : [];

  return (
    <div className="min-h-screen bg-canvas text-ink flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 bg-surface border-r border-line flex-col">
        <div className="h-16 px-6 border-b border-line flex items-center justify-between">
          <span className="font-display text-lg font-bold tracking-tight text-ink">
            EIE LEARN
          </span>
          <span className="font-mono text-[11px] text-brand-ink">Student</span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => resetFiltersForSection(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-brand-soft text-brand-ink'
                    : 'text-ink-secondary hover:text-ink hover:bg-surface-hover'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-line space-y-3">
          <ThemeSwitcher variant="compact" align="left" direction="up" />

          <button
            type="button"
            onClick={openProfileEditor}
            className="w-full text-left flex items-center gap-3 p-2 rounded-lg hover:bg-surface-hover transition-colors cursor-pointer"
          >
            <div className="w-9 h-9 rounded-full bg-brand text-white flex items-center justify-center font-display font-semibold text-sm shrink-0">
              {(profile?.displayName || 'S').charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink truncate">
                {profile?.displayName || firebaseUser?.displayName || 'Student'}
              </p>
              <p className="text-[11px] text-ink-muted font-mono truncate">
                {profile?.level || 'EIE Student'}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-ink-secondary border border-line rounded-lg hover:bg-surface-hover transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-surface flex flex-col h-full border-r border-line">
            <div className="h-16 px-5 border-b border-line flex items-center justify-between">
              <span className="font-display text-lg font-bold text-ink">
                EIE LEARN
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-ink-muted hover:text-ink"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => resetFiltersForSection(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg ${
                      active
                        ? 'bg-brand-soft text-brand-ink'
                        : 'text-ink-secondary hover:bg-surface-hover'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-line space-y-2.5">
              <ThemeSwitcher variant="compact" align="left" direction="up" />
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-ink-secondary border border-line rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-surface border-b border-line px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-ink-secondary hover:text-ink rounded-lg"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-medium text-ink-secondary truncate">
              Student Portal / {navItems.find((i) => i.id === section)?.label}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden sm:block">
              <ThemeSwitcher variant="compact" align="right" direction="down" />
            </div>
            <button
              type="button"
              onClick={openProfileEditor}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-ink-secondary border border-line-strong rounded-lg hover:bg-surface-hover hover:text-ink cursor-pointer whitespace-nowrap"
            >
              <User className="w-3.5 h-3.5" />
              <span>Profile</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {loading ? (
            <div className="flex items-center justify-center py-24 text-ink-muted gap-2 text-sm">
              <Loader2 className="w-5 h-5 animate-spin text-brand-ink" />
              <span>Loading your EIE learning workspace...</span>
            </div>
          ) : section === 'overview' ? (
            <div className="space-y-8">
              {/* Welcome & Student Profile Card */}
              <div className="bg-surface border border-line rounded-xl p-6 lg:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div>
                  <p className="text-xs font-medium text-brand-ink mb-1.5">
                    Electrical &amp; Information Engineering
                  </p>
                  <h1 className="font-display text-2xl lg:text-3xl font-bold text-ink mb-2">
                    Welcome back,{' '}
                    {profile?.displayName || firebaseUser?.displayName || 'Student'}
                  </h1>
                  <p className="text-sm text-ink-secondary">
                    <span className="font-mono font-medium text-ink">
                      {profile?.studentId || 'EIE Student'}
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span>{profile?.level || '300 Level'}</span>
                  </p>
                </div>

                {/* Quick Access to Past Questions and Lecture Notes */}
                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => resetFiltersForSection('lecture-notes')}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <FileText className="w-4 h-4" />
                    <span>Lecture Notes</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => resetFiltersForSection('past-questions')}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-ink bg-surface border border-line-strong rounded-lg hover:bg-surface-hover transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <FileQuestion className="w-4 h-4 text-brand-ink" />
                    <span>Past Questions</span>
                  </button>
                </div>
              </div>

              {/* Quick Resource Summary Metrics */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <button
                  type="button"
                  onClick={() => resetFiltersForSection('courses')}
                  className="bg-surface border border-line rounded-xl p-5 text-left hover:border-line-strong transition-colors cursor-pointer"
                >
                  <p className="text-xs text-ink-muted mb-1.5">Available Courses</p>
                  <p className="font-mono text-2xl font-bold text-ink tabular-nums">
                    {courses.length}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => resetFiltersForSection('lecture-notes')}
                  className="bg-surface border border-line rounded-xl p-5 text-left hover:border-line-strong transition-colors cursor-pointer"
                >
                  <p className="text-xs text-ink-muted mb-1.5">Lecture Notes</p>
                  <p className="font-mono text-2xl font-bold text-brand-ink tabular-nums">
                    {
                      materials.filter((m) => m.category === 'Lecture Notes')
                        .length
                    }
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => resetFiltersForSection('past-questions')}
                  className="bg-surface border border-line rounded-xl p-5 text-left hover:border-line-strong transition-colors cursor-pointer"
                >
                  <p className="text-xs text-ink-muted mb-1.5">Past Exam Papers</p>
                  <p className="font-mono text-2xl font-bold text-ink tabular-nums">
                    {
                      materials.filter(
                        (m) => m.category === 'Past Examination Questions'
                      ).length
                    }
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => resetFiltersForSection('mid-semester')}
                  className="bg-surface border border-line rounded-xl p-5 text-left hover:border-line-strong transition-colors cursor-pointer"
                >
                  <p className="text-xs text-ink-muted mb-1.5">
                    Mid-Semester Papers
                  </p>
                  <p className="font-mono text-2xl font-bold text-ink tabular-nums">
                    {
                      materials.filter(
                        (m) =>
                          m.category === 'Mid-Semester Examination Questions'
                      ).length
                    }
                  </p>
                </button>
              </div>

              {/* Recent Documents + Important Announcements Split */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-lg font-semibold text-ink">
                      Recently Uploaded Documents
                    </h2>
                    <button
                      type="button"
                      onClick={() => resetFiltersForSection('lecture-notes')}
                      className="text-xs font-medium text-brand-ink hover:underline cursor-pointer"
                    >
                      Browse all materials
                    </button>
                  </div>
                  {materials.length === 0 ? (
                    <div className="bg-surface border border-line rounded-xl p-8 text-center text-sm text-ink-muted">
                      No learning materials have been published by your department yet.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {materials.slice(0, 5).map(renderMaterialRow)}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-lg font-semibold text-ink">
                      Important Announcements
                    </h2>
                    <button
                      type="button"
                      onClick={() => resetFiltersForSection('announcements')}
                      className="text-xs font-medium text-brand-ink hover:underline cursor-pointer"
                    >
                      All notices
                    </button>
                  </div>

                  {announcements.length === 0 ? (
                    <div className="bg-surface border border-line rounded-xl p-8 text-center text-sm text-ink-muted">
                      No departmental announcements at this time.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {announcements.slice(0, 4).map((a) => (
                        <div
                          key={a.id}
                          className="bg-surface border border-line rounded-xl p-5"
                        >
                          <div className="flex items-center gap-2 text-xs text-ink-muted mb-1.5">
                            <span className="font-semibold text-brand-ink">
                              {a.category}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{a.targetLevel}</span>
                            {a.isPinned && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-medium">
                                  <Pin className="w-3 h-3" />
                                  Pinned
                                </span>
                              </>
                            )}
                          </div>
                          <h3 className="font-display text-base font-semibold text-ink mb-1.5">
                            {a.title}
                          </h3>
                          <p className="text-sm text-ink-secondary line-clamp-3 leading-relaxed">
                            {a.body}
                          </p>
                          <p className="text-xs text-ink-muted font-mono mt-2.5">
                            {formatTimestamp(a.createdAt)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Quick Course List */}
                  <div className="bg-surface border border-line rounded-xl p-5">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="font-display text-sm font-semibold text-ink">
                        Available Courses
                      </h3>
                      <button
                        type="button"
                        onClick={() => resetFiltersForSection('courses')}
                        className="text-xs font-medium text-brand-ink hover:underline cursor-pointer"
                      >
                        Full catalog
                      </button>
                    </div>
                    <div className="divide-y divide-line">
                      {courses.slice(0, 5).map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setSelectedCourseId(c.id);
                            setSection('courses');
                          }}
                          className="w-full py-2.5 flex items-center justify-between text-left hover:text-brand-ink transition-colors cursor-pointer"
                        >
                          <div className="min-w-0 pr-3">
                            <span className="font-mono text-xs font-semibold text-brand-ink mr-2">
                              {c.code}
                            </span>
                            <span className="text-xs text-ink truncate">
                              {c.title}
                            </span>
                          </div>
                          <ArrowRight className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : section === 'lecture-notes' ? (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold text-ink">
                  Lecture Notes
                </h1>
                <p className="text-sm text-ink-secondary">
                  Browse, search, preview, and download official EIE lecture notes and handouts.
                </p>
              </div>
              {renderSearchFilterToolbar()}
              {filteredSectionMaterials.length === 0 ? (
                <div className="bg-surface border border-line rounded-xl p-12 text-center text-sm text-ink-muted">
                  No lecture notes match your selected search or filters.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredSectionMaterials.map(renderMaterialRow)}
                </div>
              )}
            </div>
          ) : section === 'past-questions' ? (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold text-ink">
                  Past Examination Questions
                </h1>
                <p className="text-sm text-ink-secondary">
                  Previous semester final examination papers organized by course, academic level, and examination year.
                </p>
              </div>
              {renderSearchFilterToolbar({ showYearFilter: true })}
              {filteredSectionMaterials.length === 0 ? (
                <div className="bg-surface border border-line rounded-xl p-12 text-center text-sm text-ink-muted">
                  No past examination papers match your selected course, level, or year.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredSectionMaterials.map(renderMaterialRow)}
                </div>
              )}
            </div>
          ) : section === 'mid-semester' ? (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold text-ink">
                  Mid-Semester Examination Questions
                </h1>
                <p className="text-sm text-ink-secondary">
                  Mid-semester tests and continuous assessment question banks organized by course and level.
                </p>
              </div>
              {renderSearchFilterToolbar({ showYearFilter: true })}
              {filteredSectionMaterials.length === 0 ? (
                <div className="bg-surface border border-line rounded-xl p-12 text-center text-sm text-ink-muted">
                  No mid-semester question papers match your selected filters.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredSectionMaterials.map(renderMaterialRow)}
                </div>
              )}
            </div>
          ) : section === 'study-resources' ? (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold text-ink">
                  Study Resources
                </h1>
                <p className="text-sm text-ink-secondary">
                  Tutorials, worked study guides, assignments, and supplementary academic references.
                </p>
              </div>
              {renderSearchFilterToolbar({ showStudySubFilter: true })}
              {filteredSectionMaterials.length === 0 ? (
                <div className="bg-surface border border-line rounded-xl p-12 text-center text-sm text-ink-muted">
                  No study guides or assignments match your current filter.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredSectionMaterials.map(renderMaterialRow)}
                </div>
              )}
            </div>
          ) : section === 'courses' ? (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-bold text-ink">
                    {selectedCourse
                      ? `${selectedCourse.code}: ${selectedCourse.title}`
                      : 'Departmental Courses'}
                  </h1>
                  <p className="text-sm text-ink-secondary">
                    {selectedCourse
                      ? `${selectedCourse.level} · ${selectedCourse.semester} · ${selectedCourse.instructor}`
                      : 'Select any course to inspect its syllabus summary and all related learning materials.'}
                  </p>
                </div>
                {selectedCourse && (
                  <button
                    type="button"
                    onClick={() => setSelectedCourseId(null)}
                    className="px-4 py-2 text-xs font-semibold text-ink-secondary bg-surface border border-line-strong rounded-lg hover:bg-surface-hover cursor-pointer whitespace-nowrap"
                  >
                    Back to All Courses
                  </button>
                )}
              </div>

              {selectedCourse ? (
                <div className="space-y-6">
                  <div className="bg-surface border border-line rounded-xl p-6">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted mb-2">
                      <span className="font-mono font-semibold text-brand-ink">
                        {selectedCourse.code}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{selectedCourse.level}</span>
                      <span aria-hidden="true">·</span>
                      <span>{selectedCourse.semester}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {selectedCourse.units} Credit Units
                      </span>
                    </div>
                    <p className="text-sm text-ink-secondary leading-relaxed">
                      {selectedCourse.description ||
                        'Official Electrical & Information Engineering curriculum module.'}
                    </p>
                  </div>

                  <div className="space-y-3">
                    <h2 className="font-display text-lg font-semibold text-ink">
                      Course Learning Materials ({selectedCourseMaterials.length})
                    </h2>
                    {selectedCourseMaterials.length === 0 ? (
                      <div className="bg-surface border border-line rounded-xl p-10 text-center text-sm text-ink-muted">
                        No documents have been published for {selectedCourse.code} yet.
                      </div>
                    ) : (
                      selectedCourseMaterials.map(renderMaterialRow)
                    )}
                  </div>
                </div>
              ) : (
                <>
                  <div className="bg-surface border border-line rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="relative">
                      <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search course code, title, or lecturer..."
                        className="w-full pl-9 pr-3 py-2 text-sm bg-surface-alt text-ink border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
                      />
                    </div>
                    <select
                      aria-label="Filter courses by level"
                      value={levelFilter}
                      onChange={(e) =>
                        setLevelFilter(e.target.value as 'All' | AcademicLevel)
                      }
                      className="px-3 py-2 text-sm bg-surface-alt text-ink border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
                    >
                      <option value="All">All Levels</option>
                      {ACADEMIC_LEVELS.map((l) => (
                        <option key={l} value={l}>
                          {l}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Filter courses by semester"
                      value={semesterFilter}
                      onChange={(e) =>
                        setSemesterFilter(e.target.value as 'All' | Semester)
                      }
                      className="px-3 py-2 text-sm bg-surface-alt text-ink border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
                    >
                      <option value="All">All Semesters</option>
                      {SEMESTERS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  {filteredCourses.length === 0 ? (
                    <div className="bg-surface border border-line rounded-xl p-12 text-center text-sm text-ink-muted">
                      No courses match your search criteria.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      {filteredCourses.map((c) => {
                        const relatedCount = materials.filter(
                          (m) => m.courseId === c.id
                        ).length;
                        return (
                          <div
                            key={c.id}
                            className="bg-surface border border-line rounded-xl p-6 flex flex-col justify-between hover:border-line-strong transition-colors"
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2 text-xs text-ink-muted mb-2">
                                <span className="font-mono font-semibold text-brand-ink">
                                  {c.code}
                                </span>
                                <span className="font-mono tabular-nums">
                                  {c.level} · {c.units} Units
                                </span>
                              </div>
                              <h3 className="font-display text-lg font-semibold text-ink mb-2">
                                {c.title}
                              </h3>
                              <p className="text-sm text-ink-secondary leading-relaxed mb-4 line-clamp-2">
                                {c.description}
                              </p>
                            </div>
                            <div className="pt-4 border-t border-line flex items-center justify-between gap-3">
                              <span className="text-xs text-ink-muted truncate">
                                {c.instructor} ·{' '}
                                <span className="font-mono tabular-nums text-ink-secondary">
                                  {relatedCount} resources
                                </span>
                              </span>
                              <button
                                type="button"
                                onClick={() => setSelectedCourseId(c.id)}
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-ink hover:opacity-80 cursor-pointer whitespace-nowrap"
                              >
                                <span>Open Course</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold text-ink">
                  Departmental Announcements
                </h1>
                <p className="text-sm text-ink-secondary">
                  Official notices, examination timetables, and laboratory updates from the EIE department.
                </p>
              </div>
              {announcements.length === 0 ? (
                <div className="bg-surface border border-line rounded-xl p-12 text-center text-sm text-ink-muted">
                  No announcements have been published yet.
                </div>
              ) : (
                <div className="space-y-4">
                  {announcements.map((a) => (
                    <article
                      key={a.id}
                      className="bg-surface border border-line rounded-xl p-6"
                    >
                      <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted mb-2">
                        <span className="font-semibold text-brand-ink">
                          {a.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{a.targetLevel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatDateTime(a.createdAt)}
                        </span>
                        {a.isPinned && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-medium">
                              <Pin className="w-3 h-3" />
                              Pinned
                            </span>
                          </>
                        )}
                      </div>
                      <h2 className="font-display text-lg font-semibold text-ink mb-2">
                        {a.title}
                      </h2>
                      <p className="text-sm text-ink-secondary leading-relaxed whitespace-pre-line">
                        {a.body}
                      </p>
                      <p className="text-xs text-ink-muted mt-3">
                        Posted by {a.authorName}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Student Profile Edit Modal */}
      {profileModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface border border-line rounded-xl w-full max-w-md">
            <div className="px-6 py-4 border-b border-line flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-ink">
                Student Profile
              </h3>
              <button
                type="button"
                onClick={() => setProfileModalOpen(false)}
                className="p-1.5 text-ink-muted hover:text-ink rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveProfile} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                  Email Address
                </label>
                <input
                  type="text"
                  disabled
                  value={profile?.email || firebaseUser?.email || ''}
                  className="w-full px-3.5 py-2.5 text-sm bg-surface-alt text-ink-muted border border-line rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.displayNameMax}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-surface text-ink border border-line-strong rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Student ID
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.studentIdMax}
                    value={editStudentId}
                    onChange={(e) => setEditStudentId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-surface text-ink border border-line-strong rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Level
                  </label>
                  <select
                    value={editLevel}
                    onChange={(e) => setEditLevel(e.target.value as AcademicLevel)}
                    className="w-full px-3.5 py-2.5 text-sm bg-surface text-ink border border-line-strong rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
                  >
                    {ACADEMIC_LEVELS.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="pt-3 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setProfileModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-ink-secondary border border-line-strong rounded-lg hover:bg-surface-hover cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
                >
                  {savingProfile ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>Save Profile</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <DocumentViewerModal
        material={previewMaterial}
        onClose={() => setPreviewMaterial(null)}
      />
    </div>
  );
}
