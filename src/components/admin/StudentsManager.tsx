import React, { useMemo, useState } from 'react';
import {
  Search,
  Users,
  CheckCircle2,
  Ban,
  Edit3,
  X,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import {
  doc,
  updateDoc,
  addDoc,
  collection,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import { OperationType, handleFirestoreError } from '../../lib/firestoreErrors';
import {
  ACADEMIC_LEVELS,
  FIELD_LIMITS,
  formatTimestamp,
  type AcademicLevel,
  type AccountStatus,
  type UserProfile,
} from '../../types';

interface StudentsManagerProps {
  users: UserProfile[];
  onRefresh: () => Promise<void>;
}

export function StudentsManager({ users, onRefresh }: StudentsManagerProps) {
  const { firebaseUser, profile } = useAuth();

  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<'All' | AcademicLevel>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | AccountStatus>('All');
  const [editingStudent, setEditingStudent] = useState<UserProfile | null>(null);

  const [displayName, setDisplayName] = useState('');
  const [studentId, setStudentId] = useState('');
  const [level, setLevel] = useState<AcademicLevel | 'Staff'>('300 Level');
  const [status, setStatus] = useState<AccountStatus>('active');
  const [saving, setSaving] = useState(false);

  const students = useMemo(
    () => users.filter((u) => u.role === 'student'),
    [users]
  );

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      if (levelFilter !== 'All' && s.level !== levelFilter) return false;
      if (statusFilter !== 'All' && s.status !== statusFilter) return false;
      if (q) {
        const hay =
          `${s.displayName} ${s.email} ${s.studentId} ${s.level}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [students, searchQuery, levelFilter, statusFilter]);

  const openEditModal = (s: UserProfile) => {
    setEditingStudent(s);
    setDisplayName(s.displayName);
    setStudentId(s.studentId);
    setLevel(s.level);
    setStatus(s.status);
  };

  const logStudentActivity = async (summary: string, targetId: string) => {
    if (!firebaseUser) return;
    try {
      await addDoc(collection(db, 'activities'), {
        action: 'student_updated',
        summary: summary.slice(0, FIELD_LIMITS.activitySummaryMax),
        actorId: firebaseUser.uid,
        actorName: (
          profile?.displayName ||
          firebaseUser.displayName ||
          'Administrator'
        ).slice(0, FIELD_LIMITS.displayNameMax),
        targetType: 'student',
        targetId,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'activities');
    }
  };

  const handleToggleStatus = async (s: UserProfile) => {
    const nextStatus: AccountStatus = s.status === 'active' ? 'suspended' : 'active';
    const path = `users/${s.uid}`;
    try {
      await updateDoc(doc(db, 'users', s.uid), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
    await logStudentActivity(
      `${nextStatus === 'active' ? 'Activated' : 'Suspended'} student account ${s.displayName} (${s.studentId || s.email})`,
      s.uid
    );
    await onRefresh();
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;
    setSaving(true);
    try {
      const path = `users/${editingStudent.uid}`;
      try {
        await updateDoc(doc(db, 'users', editingStudent.uid), {
          displayName: displayName.trim().slice(0, FIELD_LIMITS.displayNameMax),
          studentId: studentId.trim().slice(0, FIELD_LIMITS.studentIdMax),
          level,
          status,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
      await logStudentActivity(
        `Updated academic record for ${displayName.trim()} (${studentId.trim()})`,
        editingStudent.uid
      );
      setEditingStudent(null);
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-ink">
          Student Management
        </h2>
        <p className="text-sm text-ink-secondary">
          Inspect registered student profiles, verify academic levels, and control portal access.
        </p>
      </div>

      <div className="bg-surface border border-line rounded-xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="sm:col-span-2 relative">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search student name, email, or matric number..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-surface-alt text-ink border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
          />
        </div>
        <select
          aria-label="Filter students by level"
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
        <select
          aria-label="Filter students by access status"
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as 'All' | AccountStatus)
          }
          className="px-3 py-2 text-sm bg-surface-alt text-ink border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
        >
          <option value="All">All Account Statuses</option>
          <option value="active">Active Only</option>
          <option value="suspended">Suspended Only</option>
        </select>
      </div>

      <div className="bg-surface border border-line rounded-xl overflow-hidden">
        {filteredStudents.length === 0 ? (
          <div className="p-12 text-center">
            <Users className="w-10 h-10 text-ink-muted/40 mx-auto mb-3" />
            <p className="font-display text-base font-semibold text-ink mb-1">
              No registered students found
            </p>
            <p className="text-sm text-ink-muted">
              Students appear here automatically after signing in via the Student Portal.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-line bg-surface-alt text-xs font-semibold text-ink-muted">
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Matric / ID</th>
                  <th className="py-3 px-4">Academic Level</th>
                  <th className="py-3 px-4">Registered</th>
                  <th className="py-3 px-4">Access Status</th>
                  <th className="py-3 px-4 text-right">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-sm">
                {filteredStudents.map((s) => (
                  <tr key={s.uid} className="hover:bg-surface-hover/60 transition-colors">
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-ink">{s.displayName}</p>
                      <p className="text-xs text-ink-muted">{s.email}</p>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-ink-secondary whitespace-nowrap">
                      {s.studentId || 'Unassigned'}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-ink-secondary">
                      <span className="font-medium text-ink">{s.level}</span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-ink-muted font-mono tabular-nums whitespace-nowrap">
                      {formatTimestamp(s.createdAt)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {s.status === 'active' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-400">
                          <ShieldAlert className="w-3.5 h-3.5" />
                          Suspended
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(s)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-ink-secondary border border-line rounded-md hover:bg-surface-hover cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(s)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border rounded-md cursor-pointer ${
                            s.status === 'active'
                              ? 'text-red-700 dark:text-red-400 border-red-200 dark:border-red-800 hover:bg-red-50 dark:hover:bg-red-950/40'
                              : 'text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                          }`}
                        >
                          {s.status === 'active' ? (
                            <>
                              <Ban className="w-3.5 h-3.5" />
                              Suspend
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Restore
                            </>
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editingStudent && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface border border-line rounded-xl w-full max-w-lg">
            <div className="px-6 py-4 border-b border-line flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-ink">
                Manage Student Account
              </h3>
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="p-1.5 text-ink-muted hover:text-ink rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveStudent} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.displayNameMax}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-surface text-ink border border-line-strong rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Student ID
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.studentIdMax}
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-surface text-ink border border-line-strong rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Level
                  </label>
                  <select
                    value={level}
                    onChange={(e) =>
                      setLevel(e.target.value as AcademicLevel | 'Staff')
                    }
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
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                  Account Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as AccountStatus)}
                  className="w-full px-3.5 py-2.5 text-sm bg-surface text-ink border border-line-strong rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
                >
                  <option value="active">Active (Full Student Access)</option>
                  <option value="suspended">Suspended (Blocked from Materials)</option>
                </select>
              </div>

              <div className="pt-4 border-t border-line flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="px-4 py-2 text-sm font-medium text-ink-secondary border border-line-strong rounded-lg hover:bg-surface-hover cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Save Student Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
