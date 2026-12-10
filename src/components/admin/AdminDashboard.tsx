import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  FileText,
  BookOpen,
  Users,
  Bell,
  LogOut,
  Eye,
  Clock,
  Sparkles,
  Loader2,
  Menu,
  X,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import {
  collection,
  getDocs,
  limit,
  orderBy,
  query,
} from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import { OperationType, handleFirestoreError } from '../../lib/firestoreErrors';
import { seedCurriculumIfEmpty } from '../../lib/seedCurriculum';
import {
  formatDateTime,
  formatTimestamp,
  type ActivityLog,
  type AdminInvite,
  type AdminRecord,
  type Announcement,
  type Course,
  type LearningMaterial,
  type UserProfile,
} from '../../types';
import { MaterialsManager } from './MaterialsManager';
import { CoursesManager } from './CoursesManager';
import { StudentsManager } from './StudentsManager';
import { AnnouncementsManager } from './AnnouncementsManager';
import { AdminsManager, AddAdminModal } from './AdminsManager';
import { DocumentViewerModal } from '../DocumentViewerModal';
import { ThemeSwitcher } from '../ThemeSwitcher';

type AdminTab = 'overview' | 'materials' | 'courses' | 'students' | 'admins' | 'announcements';

interface AdminDashboardProps {
  onNavigate: (path: string) => void;
}

const ADMIN_AVATAR = '/src/assets/images/avatar_eie_admin_1796866102110.jpg';

export function AdminDashboard({ onNavigate }: AdminDashboardProps) {
  const { authReady, firebaseUser, profile, logout } = useAuth();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [courses, setCourses] = useState<Course[]>([]);
  const [materials, setMaterials] = useState<LearningMaterial[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [adminInvites, setAdminInvites] = useState<AdminInvite[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [addAdminOpen, setAddAdminOpen] = useState(false);

  const [previewMaterial, setPreviewMaterial] = useState<LearningMaterial | null>(
    null
  );

  const fetchAllAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const [
        coursesSnap,
        materialsSnap,
        usersSnap,
        adminsSnap,
        invitesSnap,
        annSnap,
        actSnap,
      ] = await Promise.all([
        getDocs(query(collection(db, 'courses'), limit(100))).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, 'courses')
        ),
        getDocs(
          query(
            collection(db, 'materials'),
            orderBy('createdAt', 'desc'),
            limit(150)
          )
        ).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, 'materials')
        ),
        getDocs(query(collection(db, 'users'), limit(150))).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, 'users')
        ),
        getDocs(query(collection(db, 'admins'), limit(100))).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, 'admins')
        ),
        getDocs(query(collection(db, 'adminInvites'), limit(100))).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, 'adminInvites')
        ),
        getDocs(
          query(
            collection(db, 'announcements'),
            orderBy('createdAt', 'desc'),
            limit(80)
          )
        ).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, 'announcements')
        ),
        getDocs(
          query(
            collection(db, 'activities'),
            orderBy('createdAt', 'desc'),
            limit(25)
          )
        ).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, 'activities')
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
      setUsers(usersSnap.docs.map((d) => d.data() as UserProfile));
      setAdmins(adminsSnap.docs.map((d) => d.data() as AdminRecord));
      setAdminInvites(
        invitesSnap.docs.map((d) => ({ id: d.id, ...d.data() } as AdminInvite))
      );
      setAnnouncements(
        annSnap.docs.map((d) => ({ id: d.id, ...d.data() } as Announcement))
      );
      setActivities(
        actSnap.docs.map((d) => ({ id: d.id, ...d.data() } as ActivityLog))
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    fetchAllAdminData();
  }, [authReady, firebaseUser, fetchAllAdminData]);

  const metrics = useMemo(() => {
    const totalStudents = users.filter((u) => u.role === 'student').length;
    const totalLectureNotes = materials.filter(
      (m) => m.category === 'Lecture Notes'
    ).length;
    const totalPastQuestions = materials.filter(
      (m) => m.category === 'Past Examination Questions'
    ).length;
    const totalMidSemQuestions = materials.filter(
      (m) => m.category === 'Mid-Semester Examination Questions'
    ).length;
    const totalCourses = courses.length;

    return {
      totalStudents,
      totalLectureNotes,
      totalPastQuestions,
      totalMidSemQuestions,
      totalCourses,
    };
  }, [users, materials, courses]);

  const handleSeedSample = async () => {
    if (!firebaseUser) return;
    setSeeding(true);
    try {
      await seedCurriculumIfEmpty(
        firebaseUser.uid,
        profile?.displayName || firebaseUser.displayName || 'Administrator',
        true
      );
      await fetchAllAdminData();
    } finally {
      setSeeding(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    onNavigate('/');
  };

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'materials', label: 'Materials', icon: FileText },
    { id: 'courses', label: 'Courses', icon: BookOpen },
    { id: 'students', label: 'Students', icon: Users },
    { id: 'admins', label: 'Admins', icon: ShieldCheck },
    { id: 'announcements', label: 'Announcements', icon: Bell },
  ];

  const tabHeading: Record<AdminTab, string> = {
    overview: 'Admin Console / Dashboard Overview',
    materials: 'Admin Console / Learning Materials',
    courses: 'Admin Console / Course Catalog',
    students: 'Admin Console / Student Directory',
    admins: 'Admin Console / Administrator Access',
    announcements: 'Admin Console / Departmental Announcements',
  };

  return (
    <div className="min-h-screen bg-canvas text-ink flex">
      {/* Sidebar (Desktop) */}
      <aside className="hidden lg:flex w-64 shrink-0 bg-rail text-white/85 flex-col border-r border-rail-border">
        <div className="h-16 px-6 border-b border-rail-border flex items-center justify-between">
          <span className="font-display text-lg font-bold tracking-tight text-white">
            EIE LEARN
          </span>
          <span className="font-mono text-[11px] text-highlight">Admin</span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-brand text-white'
                    : 'text-white/65 hover:text-white hover:bg-rail-hover'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-rail-border space-y-3">
          <ThemeSwitcher variant="rail" align="left" direction="up" />

          <div className="flex items-center gap-3 pt-1">
            <img
              src={profile?.photoUrl || ADMIN_AVATAR}
              alt={profile?.displayName || 'Administrator'}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full object-cover border border-rail-border bg-rail-hover shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">
                {profile?.displayName || 'Department Admin'}
              </p>
              <p className="text-[11px] text-white/55 truncate">
                {profile?.email || firebaseUser?.email}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white/80 border border-rail-border rounded-lg hover:bg-rail-hover hover:text-white transition-colors cursor-pointer"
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
          <aside className="relative z-10 w-64 bg-rail text-white/85 flex flex-col h-full">
            <div className="h-16 px-5 border-b border-rail-border flex items-center justify-between">
              <span className="font-display text-lg font-bold text-white">
                EIE LEARN Admin
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-white/60 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg ${
                      active
                        ? 'bg-brand text-white'
                        : 'text-white/65 hover:text-white hover:bg-rail-hover'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-rail-border space-y-2.5">
              <ThemeSwitcher variant="rail" align="left" direction="up" />
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white/80 border border-rail-border rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-surface border-b border-line px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-ink-secondary hover:text-ink rounded-lg"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-medium text-ink-secondary truncate">
              {tabHeading[activeTab]}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setAddAdminOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-ink bg-surface border border-line-strong rounded-lg hover:bg-surface-hover transition-colors cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5 text-brand-ink" />
              <span>Add Admin</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('materials')}
              className="px-4 py-2 text-xs font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover transition-colors cursor-pointer whitespace-nowrap"
            >
              Manage Materials
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {loading ? (
            <div className="flex items-center justify-center py-24 text-ink-muted gap-2 text-sm">
              <Loader2 className="w-5 h-5 animate-spin text-brand-ink" />
              <span>Loading administrative console...</span>
            </div>
          ) : activeTab === 'overview' ? (
            <div className="space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl lg:text-3xl font-bold text-ink">
                    Departmental Overview
                  </h1>
                  <p className="text-sm text-ink-secondary">
                    Monitor student enrollment, course catalog, and uploaded academic archives.
                  </p>
                </div>
                {courses.length === 0 && (
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={handleSeedSample}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover disabled:opacity-60 cursor-pointer whitespace-nowrap"
                  >
                    {seeding ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Sparkles className="w-4 h-4" />
                    )}
                    <span>Populate Sample EIE Curriculum</span>
                  </button>
                )}
              </div>

              {/* 5-KPI Overview Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <div className="bg-surface border border-line rounded-xl p-5">
                  <p className="text-xs text-ink-muted mb-2">Registered Students</p>
                  <p className="font-mono text-3xl font-bold text-ink tabular-nums">
                    {metrics.totalStudents}
                  </p>
                </div>
                <div className="bg-surface border border-line rounded-xl p-5">
                  <p className="text-xs text-ink-muted mb-2">Lecture Notes</p>
                  <p className="font-mono text-3xl font-bold text-brand-ink tabular-nums">
                    {metrics.totalLectureNotes}
                  </p>
                </div>
                <div className="bg-surface border border-line rounded-xl p-5">
                  <p className="text-xs text-ink-muted mb-2">Past Exam Questions</p>
                  <p className="font-mono text-3xl font-bold text-ink tabular-nums">
                    {metrics.totalPastQuestions}
                  </p>
                </div>
                <div className="bg-surface border border-line rounded-xl p-5">
                  <p className="text-xs text-ink-muted mb-2">Mid-Semester Papers</p>
                  <p className="font-mono text-3xl font-bold text-ink tabular-nums">
                    {metrics.totalMidSemQuestions}
                  </p>
                </div>
                <div className="bg-surface border border-line rounded-xl p-5">
                  <p className="text-xs text-ink-muted mb-2">Available Courses</p>
                  <p className="font-mono text-3xl font-bold text-ink tabular-nums">
                    {metrics.totalCourses}
                  </p>
                </div>
              </div>

              {/* Recent Uploads & Activity Feed */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-surface border border-line rounded-xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-line flex items-center justify-between">
                    <h2 className="font-display text-base font-semibold text-ink">
                      Recent Document Uploads
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('materials')}
                      className="text-xs font-medium text-brand-ink hover:underline cursor-pointer"
                    >
                      View all
                    </button>
                  </div>
                  {materials.length === 0 ? (
                    <div className="p-8 text-center text-sm text-ink-muted">
                      No learning materials uploaded yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-line">
                      {materials.slice(0, 6).map((m) => (
                        <div
                          key={m.id}
                          className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-surface-hover/60"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-ink truncate">
                              {m.title}
                            </p>
                            <p className="text-xs text-ink-muted mt-0.5 truncate">
                              <span className="font-mono text-brand-ink">
                                {m.courseCode}
                              </span>
                              {' · '}
                              {m.category}
                              {' · '}
                              {formatTimestamp(m.createdAt)}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setPreviewMaterial(m)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-ink-secondary border border-line rounded-lg hover:bg-surface-hover shrink-0 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 bg-surface border border-line rounded-xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-line flex items-center justify-between">
                    <h2 className="font-display text-base font-semibold text-ink">
                      Recent Administrative Activities
                    </h2>
                    <Clock className="w-4 h-4 text-ink-muted" />
                  </div>
                  {activities.length === 0 ? (
                    <div className="p-8 text-center text-sm text-ink-muted">
                      No recent administrative actions recorded.
                    </div>
                  ) : (
                    <div className="divide-y divide-line">
                      {activities.slice(0, 7).map((act) => (
                        <div key={act.id} className="px-6 py-3.5">
                          <p className="text-sm text-ink leading-snug">
                            {act.summary}
                          </p>
                          <p className="text-xs text-ink-muted mt-1 font-mono tabular-nums">
                            {act.actorName} · {formatDateTime(act.createdAt)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : activeTab === 'materials' ? (
            <MaterialsManager
              materials={materials}
              courses={courses}
              onRefresh={fetchAllAdminData}
              onPreview={setPreviewMaterial}
            />
          ) : activeTab === 'courses' ? (
            <CoursesManager
              courses={courses}
              materials={materials}
              onRefresh={fetchAllAdminData}
            />
          ) : activeTab === 'students' ? (
            <StudentsManager users={users} onRefresh={fetchAllAdminData} />
          ) : activeTab === 'admins' ? (
            <AdminsManager
              admins={admins}
              invites={adminInvites}
              users={users}
              onOpenAddModal={() => setAddAdminOpen(true)}
              onRefresh={fetchAllAdminData}
            />
          ) : (
            <AnnouncementsManager
              announcements={announcements}
              onRefresh={fetchAllAdminData}
            />
          )}
        </main>
      </div>

      <AddAdminModal
        open={addAdminOpen}
        onClose={() => setAddAdminOpen(false)}
        users={users}
        admins={admins}
        invites={adminInvites}
        onSuccess={fetchAllAdminData}
      />

      <DocumentViewerModal
        material={previewMaterial}
        onClose={() => setPreviewMaterial(null)}
      />
    </div>
  );
}
