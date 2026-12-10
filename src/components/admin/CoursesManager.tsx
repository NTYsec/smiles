import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  BookOpen,
  X,
  AlertCircle,
  Loader2,
  CheckCircle2,
  Archive,
} from 'lucide-react';
import {
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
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
  SEMESTERS,
  type AcademicLevel,
  type Course,
  type LearningMaterial,
  type Semester,
} from '../../types';

interface CoursesManagerProps {
  courses: Course[];
  materials: LearningMaterial[];
  onRefresh: () => Promise<void>;
}

export function CoursesManager({
  courses,
  materials,
  onRefresh,
}: CoursesManagerProps) {
  const { firebaseUser, profile } = useAuth();

  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<'All' | AcademicLevel>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);

  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [level, setLevel] = useState<AcademicLevel>('300 Level');
  const [semester, setSemester] = useState<Semester>('First Semester');
  const [units, setUnits] = useState(3);
  const [instructor, setInstructor] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<'active' | 'archived'>('active');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const materialCountByCourse = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const m of materials) {
      counts[m.courseId] = (counts[m.courseId] || 0) + 1;
    }
    return counts;
  }, [materials]);

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return courses.filter((c) => {
      if (levelFilter !== 'All' && c.level !== levelFilter) return false;
      if (q) {
        const hay = `${c.code} ${c.title} ${c.instructor} ${c.level}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [courses, searchQuery, levelFilter]);

  const openCreateModal = () => {
    setEditingCourse(null);
    setCode('');
    setTitle('');
    setLevel('300 Level');
    setSemester('First Semester');
    setUnits(3);
    setInstructor('');
    setDescription('');
    setStatus('active');
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEditModal = (c: Course) => {
    setEditingCourse(c);
    setCode(c.code);
    setTitle(c.title);
    setLevel(c.level);
    setSemester(c.semester);
    setUnits(c.units);
    setInstructor(c.instructor);
    setDescription(c.description);
    setStatus(c.status);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setErrorMsg(null);

    const cleanCode = code.trim().toUpperCase().slice(0, FIELD_LIMITS.courseCodeMax);
    const cleanTitle = title.trim().slice(0, FIELD_LIMITS.courseTitleMax);
    const cleanInstructor = instructor.trim().slice(0, FIELD_LIMITS.instructorMax);
    const cleanDesc = description.trim().slice(0, FIELD_LIMITS.courseDescriptionMax);
    const cleanUnits = Math.min(6, Math.max(1, Math.trunc(Number(units) || 3)));

    if (!FIELD_LIMITS.courseCodePattern.test(cleanCode)) {
      setErrorMsg(
        'Course code must be 3–20 uppercase letters, digits, spaces, or hyphens (e.g. EEE 301).'
      );
      return;
    }
    if (cleanTitle.length < 3) {
      setErrorMsg('Course title must be at least 3 characters.');
      return;
    }
    if (cleanInstructor.length < 2) {
      setErrorMsg('Please enter the course lecturer or coordinator name.');
      return;
    }

    setSubmitting(true);
    try {
      const actorName = (
        profile?.displayName ||
        firebaseUser.displayName ||
        'Administrator'
      ).slice(0, FIELD_LIMITS.displayNameMax);

      if (editingCourse) {
        const path = `courses/${editingCourse.id}`;
        try {
          await updateDoc(doc(db, 'courses', editingCourse.id), {
            code: cleanCode,
            title: cleanTitle,
            level,
            semester,
            units: cleanUnits,
            instructor: cleanInstructor,
            description: cleanDesc,
            status,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }

        try {
          await addDoc(collection(db, 'activities'), {
            action: 'course_updated',
            summary: `Updated course ${cleanCode} — ${cleanTitle}`,
            actorId: firebaseUser.uid,
            actorName,
            targetType: 'course',
            targetId: editingCourse.id,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, 'activities');
        }
      } else {
        const slug = cleanCode
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');
        const newId = `${slug}_${Date.now().toString(36)}`;
        const path = `courses/${newId}`;

        try {
          await setDoc(doc(db, 'courses', newId), {
            code: cleanCode,
            title: cleanTitle,
            level,
            semester,
            units: cleanUnits,
            instructor: cleanInstructor,
            description: cleanDesc,
            status,
            createdBy: firebaseUser.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }

        try {
          await addDoc(collection(db, 'activities'), {
            action: 'course_created',
            summary: `Created course ${cleanCode} — ${cleanTitle}`,
            actorId: firebaseUser.uid,
            actorName,
            targetType: 'course',
            targetId: newId,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, 'activities');
        }
      }

      setModalOpen(false);
      await onRefresh();
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteCourse = async (c: Course) => {
    const linked = materialCountByCourse[c.id] || 0;
    if (linked > 0) {
      setErrorMsg(
        `Cannot delete ${c.code} while ${linked} learning material(s) are linked to it. Reassign or delete those materials first, or archive the course instead.`
      );
      return;
    }
    try {
      await deleteDoc(doc(db, 'courses', c.id));
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `courses/${c.id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-ink">
            Course Management
          </h2>
          <p className="text-sm text-ink-secondary">
            Create and maintain departmental course codes, academic levels, and assigned lecturers.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Course
        </button>
      </div>

      {errorMsg && !modalOpen && (
        <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-red-700 dark:text-red-300 hover:opacity-80 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="bg-surface border border-line rounded-xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by course code, title, or instructor..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-surface-alt text-ink border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
          />
        </div>
        <select
          aria-label="Filter courses by level"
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
      </div>

      <div className="bg-surface border border-line rounded-xl overflow-hidden">
        {filteredCourses.length === 0 ? (
          <div className="p-12 text-center">
            <BookOpen className="w-10 h-10 text-ink-muted/40 mx-auto mb-3" />
            <p className="font-display text-base font-semibold text-ink mb-1">
              No courses found
            </p>
            <p className="text-sm text-ink-muted">
              Create a new EIE course to begin organizing learning materials.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-line bg-surface-alt text-xs font-semibold text-ink-muted">
                  <th className="py-3 px-4">Course Code &amp; Title</th>
                  <th className="py-3 px-4">Level &amp; Semester</th>
                  <th className="py-3 px-4">Instructor</th>
                  <th className="py-3 px-4 text-right">Units</th>
                  <th className="py-3 px-4 text-right">Materials</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-sm">
                {filteredCourses.map((c) => (
                  <tr key={c.id} className="hover:bg-surface-hover/60 transition-colors">
                    <td className="py-3.5 px-4 max-w-sm">
                      <p className="font-mono text-xs font-semibold text-brand-ink">
                        {c.code}
                      </p>
                      <p className="font-semibold text-ink truncate">{c.title}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-ink-secondary whitespace-nowrap">
                      {c.level} · {c.semester}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-ink-secondary whitespace-nowrap">
                      {c.instructor}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-ink-secondary">
                      {c.units}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-ink-secondary">
                      {materialCountByCourse[c.id] || 0}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                          c.status === 'active'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-ink-muted'
                        }`}
                      >
                        {c.status === 'active' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <Archive className="w-3.5 h-3.5" />
                        )}
                        <span>{c.status === 'active' ? 'Active' : 'Archived'}</span>
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(c)}
                          title="Edit Course"
                          className="p-1.5 text-ink-secondary hover:text-ink hover:bg-surface-hover rounded-md transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCourse(c)}
                          title="Delete Course"
                          className="p-1.5 text-ink-secondary hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-md transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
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

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface border border-line rounded-xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-line flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-ink">
                {editingCourse ? 'Edit Course' : 'Create New Course'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-ink-muted hover:text-ink rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCourse} className="p-6 space-y-4">
              {errorMsg && (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Course Code
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.courseCodeMax}
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="EEE 301"
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-surface text-ink border border-line-strong rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Course Title
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.courseTitleMax}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Electromagnetic Field Theory"
                    className="w-full px-3.5 py-2.5 text-sm bg-surface text-ink border border-line-strong rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Level
                  </label>
                  <select
                    value={level}
                    onChange={(e) => setLevel(e.target.value as AcademicLevel)}
                    className="w-full px-3.5 py-2.5 text-sm bg-surface text-ink border border-line-strong rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
                  >
                    {ACADEMIC_LEVELS.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Semester
                  </label>
                  <select
                    value={semester}
                    onChange={(e) => setSemester(e.target.value as Semester)}
                    className="w-full px-3.5 py-2.5 text-sm bg-surface text-ink border border-line-strong rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
                  >
                    {SEMESTERS.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Credit Units
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={6}
                    required
                    value={units}
                    onChange={(e) => setUnits(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-surface text-ink border border-line-strong rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Course Lecturer / Coordinator
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.instructorMax}
                    value={instructor}
                    onChange={(e) => setInstructor(e.target.value)}
                    placeholder="Prof. Daniel Mensah"
                    className="w-full px-3.5 py-2.5 text-sm bg-surface text-ink border border-line-strong rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Course Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) =>
                      setStatus(e.target.value as 'active' | 'archived')
                    }
                    className="w-full px-3.5 py-2.5 text-sm bg-surface text-ink border border-line-strong rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
                  >
                    <option value="active">Active (Visible to Students)</option>
                    <option value="archived">Archived (Hidden)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                  Course Synopsis
                </label>
                <textarea
                  rows={3}
                  maxLength={FIELD_LIMITS.courseDescriptionMax}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Outline the core modules, learning outcomes, and prerequisites..."
                  className="w-full px-3.5 py-2.5 text-sm bg-surface text-ink border border-line-strong rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
                />
              </div>

              <div className="pt-4 border-t border-line flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-ink-secondary border border-line-strong rounded-lg hover:bg-surface-hover cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover disabled:opacity-60 cursor-pointer"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{editingCourse ? 'Update Course' : 'Create Course'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
