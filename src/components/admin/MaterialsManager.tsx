import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Upload,
  FileText,
  Edit3,
  RefreshCw,
  Trash2,
  Eye,
  CheckCircle2,
  EyeOff,
  X,
  AlertCircle,
  Loader2,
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
  MATERIAL_CATEGORIES,
  SEMESTERS,
  formatBytes,
  formatTimestamp,
  type AcademicLevel,
  type Course,
  type LearningMaterial,
  type MaterialCategory,
  type Semester,
} from '../../types';

interface MaterialsManagerProps {
  materials: LearningMaterial[];
  courses: Course[];
  onRefresh: () => Promise<void>;
  onPreview: (material: LearningMaterial) => void;
}

export function MaterialsManager({
  materials,
  courses,
  onRefresh,
  onPreview,
}: MaterialsManagerProps) {
  const { firebaseUser, profile, getIdToken } = useAuth();

  const [categoryTab, setCategoryTab] = useState<'All' | MaterialCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<'All' | AcademicLevel>('All');
  const [semesterFilter, setSemesterFilter] = useState<'All' | Semester>('All');
  const [courseFilter, setCourseFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Published' | 'Draft'>('All');

  const [uploadOpen, setUploadOpen] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<LearningMaterial | null>(null);
  const [replacingMaterial, setReplacingMaterial] = useState<LearningMaterial | null>(null);
  const [deletingMaterial, setDeletingMaterial] = useState<LearningMaterial | null>(null);

  // Upload / Edit Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [courseId, setCourseId] = useState('');
  const [level, setLevel] = useState<AcademicLevel>('300 Level');
  const [semester, setSemester] = useState<Semester>('First Semester');
  const [category, setCategory] = useState<MaterialCategory>('Lecture Notes');
  const [examYear, setExamYear] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeCourses = useMemo(
    () => courses.filter((c) => c.status === 'active'),
    [courses]
  );

  const filteredMaterials = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return materials.filter((m) => {
      if (categoryTab !== 'All' && m.category !== categoryTab) return false;
      if (levelFilter !== 'All' && m.level !== levelFilter) return false;
      if (semesterFilter !== 'All' && m.semester !== semesterFilter) return false;
      if (courseFilter !== 'All' && m.courseId !== courseFilter) return false;
      if (statusFilter === 'Published' && !m.isPublished) return false;
      if (statusFilter === 'Draft' && m.isPublished) return false;
      if (q) {
        const hay =
          `${m.title} ${m.description} ${m.courseCode} ${m.courseTitle} ${m.fileName} ${m.examYear}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    materials,
    categoryTab,
    searchQuery,
    levelFilter,
    semesterFilter,
    courseFilter,
    statusFilter,
  ]);

  const openUploadModal = () => {
    const firstCourse = activeCourses[0] || courses[0];
    setTitle('');
    setDescription('');
    setCourseId(firstCourse ? firstCourse.id : '');
    setLevel(firstCourse ? firstCourse.level : '300 Level');
    setSemester(firstCourse ? firstCourse.semester : 'First Semester');
    setCategory(categoryTab !== 'All' ? categoryTab : 'Lecture Notes');
    setExamYear('');
    setIsPublished(true);
    setSelectedFile(null);
    setErrorMsg(null);
    setUploadOpen(true);
  };

  const openEditModal = (m: LearningMaterial) => {
    setEditingMaterial(m);
    setTitle(m.title);
    setDescription(m.description);
    setCourseId(m.courseId);
    setLevel(m.level);
    setSemester(m.semester);
    setCategory(m.category);
    setExamYear(m.examYear || '');
    setIsPublished(m.isPublished);
    setErrorMsg(null);
  };

  const openReplaceModal = (m: LearningMaterial) => {
    setReplacingMaterial(m);
    setSelectedFile(null);
    setErrorMsg(null);
  };

  const handleCourseChange = (newCourseId: string) => {
    setCourseId(newCourseId);
    const found = courses.find((c) => c.id === newCourseId);
    if (found) {
      setLevel(found.level);
      setSemester(found.semester);
    }
  };

  const uploadBinaryFile = async (file: File) => {
    const token = await getIdToken();
    if (!token) throw new Error('Authentication session expired. Please sign in again.');
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch('/api/files/upload', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Document upload failed.');
    }
    return data as {
      fileId: string;
      fileName: string;
      fileExtension: string;
      fileMimeType: string;
      fileSizeBytes: number;
    };
  };

  const logActivity = async (
    action:
      | 'material_uploaded'
      | 'material_updated'
      | 'material_replaced'
      | 'material_published'
      | 'material_unpublished'
      | 'material_deleted',
    summary: string,
    targetId: string
  ) => {
    if (!firebaseUser) return;
    try {
      await addDoc(collection(db, 'activities'), {
        action,
        summary: summary.slice(0, FIELD_LIMITS.activitySummaryMax),
        actorId: firebaseUser.uid,
        actorName: (
          profile?.displayName ||
          firebaseUser.displayName ||
          'Administrator'
        ).slice(0, FIELD_LIMITS.displayNameMax),
        targetType: 'material',
        targetId,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'activities');
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setErrorMsg(null);

    const trimmedTitle = title.trim();
    const trimmedDesc = description.trim();
    const chosenCourse = courses.find((c) => c.id === courseId);

    if (trimmedTitle.length < 3) {
      setErrorMsg('Document title must be at least 3 characters.');
      return;
    }
    if (!trimmedDesc) {
      setErrorMsg('Please enter a short description for this document.');
      return;
    }
    if (!chosenCourse) {
      setErrorMsg('Please select a valid course first.');
      return;
    }
    if (!selectedFile) {
      setErrorMsg('Please select a PDF, DOC, DOCX, or study document file to upload.');
      return;
    }

    setSubmitting(true);
    try {
      const uploaded = await uploadBinaryFile(selectedFile);
      const materialId = `mat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      await setDoc(doc(db, 'materials', materialId), {
        title: trimmedTitle.slice(0, FIELD_LIMITS.materialTitleMax),
        description: trimmedDesc.slice(0, FIELD_LIMITS.materialDescriptionMax),
        courseId: chosenCourse.id,
        courseCode: chosenCourse.code,
        courseTitle: chosenCourse.title.slice(0, FIELD_LIMITS.courseTitleMax),
        level,
        semester,
        category,
        examYear: examYear.trim().slice(0, FIELD_LIMITS.examYearMax),
        fileName: uploaded.fileName.slice(0, 255),
        fileExtension: uploaded.fileExtension.slice(0, 16),
        fileMimeType: uploaded.fileMimeType.slice(0, 120),
        fileSizeBytes: Math.trunc(uploaded.fileSizeBytes),
        fileId: uploaded.fileId,
        isPublished,
        uploadedBy: firebaseUser.uid,
        uploadedByName: (
          profile?.displayName ||
          firebaseUser.displayName ||
          'Administrator'
        ).slice(0, FIELD_LIMITS.displayNameMax),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await logActivity(
        'material_uploaded',
        `Uploaded "${trimmedTitle}" (${chosenCourse.code} · ${category})`,
        materialId
      );
      setUploadOpen(false);
      await onRefresh();
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('{')) {
        throw err;
      }
      setErrorMsg(err instanceof Error ? err.message : 'Unable to upload material.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMaterial) return;
    setErrorMsg(null);

    const trimmedTitle = title.trim();
    const trimmedDesc = description.trim();
    const chosenCourse = courses.find((c) => c.id === courseId);

    if (trimmedTitle.length < 3 || !trimmedDesc || !chosenCourse) {
      setErrorMsg('Title, description, and course selection are required.');
      return;
    }

    setSubmitting(true);
    try {
      const path = `materials/${editingMaterial.id}`;
      try {
        await updateDoc(doc(db, 'materials', editingMaterial.id), {
          title: trimmedTitle.slice(0, FIELD_LIMITS.materialTitleMax),
          description: trimmedDesc.slice(0, FIELD_LIMITS.materialDescriptionMax),
          courseId: chosenCourse.id,
          courseCode: chosenCourse.code,
          courseTitle: chosenCourse.title.slice(0, FIELD_LIMITS.courseTitleMax),
          level,
          semester,
          category,
          examYear: examYear.trim().slice(0, FIELD_LIMITS.examYearMax),
          isPublished,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }

      await logActivity(
        'material_updated',
        `Updated details for "${trimmedTitle}" (${chosenCourse.code})`,
        editingMaterial.id
      );
      setEditingMaterial(null);
      await onRefresh();
    } finally {
      setSubmitting(false);
    }
  };

  const handleReplaceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replacingMaterial || !selectedFile) {
      setErrorMsg('Please select a replacement document file.');
      return;
    }
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const uploaded = await uploadBinaryFile(selectedFile);
      const oldFileId = replacingMaterial.fileId;
      const path = `materials/${replacingMaterial.id}`;

      try {
        await updateDoc(doc(db, 'materials', replacingMaterial.id), {
          fileName: uploaded.fileName.slice(0, 255),
          fileExtension: uploaded.fileExtension.slice(0, 16),
          fileMimeType: uploaded.fileMimeType.slice(0, 120),
          fileSizeBytes: Math.trunc(uploaded.fileSizeBytes),
          fileId: uploaded.fileId,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }

      if (oldFileId && !oldFileId.startsWith('sample_')) {
        const token = await getIdToken();
        if (token) {
          await fetch(`/api/files/${encodeURIComponent(oldFileId)}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` },
          }).catch(() => undefined);
        }
      }

      await logActivity(
        'material_replaced',
        `Replaced document file for "${replacingMaterial.title}" with ${uploaded.fileName}`,
        replacingMaterial.id
      );
      setReplacingMaterial(null);
      await onRefresh();
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('{')) throw err;
      setErrorMsg(err instanceof Error ? err.message : 'Unable to replace document.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTogglePublish = async (m: LearningMaterial) => {
    const nextState = !m.isPublished;
    const path = `materials/${m.id}`;
    try {
      await updateDoc(doc(db, 'materials', m.id), {
        isPublished: nextState,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
    await logActivity(
      nextState ? 'material_published' : 'material_unpublished',
      `${nextState ? 'Published' : 'Unpublished'} "${m.title}" (${m.courseCode})`,
      m.id
    );
    await onRefresh();
  };

  const handleConfirmDelete = async () => {
    if (!deletingMaterial) return;
    setSubmitting(true);
    const target = deletingMaterial;
    try {
      try {
        await deleteDoc(doc(db, 'materials', target.id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `materials/${target.id}`);
      }
      if (target.fileId && !target.fileId.startsWith('sample_')) {
        const token = await getIdToken();
        if (token) {
          await fetch(`/api/files/${encodeURIComponent(target.fileId)}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` },
          }).catch(() => undefined);
        }
      }
      await logActivity(
        'material_deleted',
        `Deleted "${target.title}" (${target.courseCode})`,
        target.id
      );
      setDeletingMaterial(null);
      await onRefresh();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-ink">
            Learning Materials Management
          </h2>
          <p className="text-sm text-ink-secondary">
            Upload, edit, replace, publish, and organize EIE academic resources across all categories.
          </p>
        </div>
        <button
          type="button"
          onClick={openUploadModal}
          disabled={courses.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Upload Document
        </button>
      </div>

      {/* Category Segmented Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-line">
        {(['All', ...MATERIAL_CATEGORIES] as const).map((cat) => {
          const active = categoryTab === cat;
          const count =
            cat === 'All'
              ? materials.length
              : materials.filter((m) => m.category === cat).length;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryTab(cat)}
              className={`px-3.5 py-2 text-xs font-medium rounded-t-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                active
                  ? 'border-brand text-brand-ink bg-brand-soft/70'
                  : 'border-transparent text-ink-secondary hover:text-ink hover:bg-surface-hover/60'
              }`}
            >
              {cat}{' '}
              <span className="font-mono tabular-nums text-ink-muted ml-1">
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search and Multi-Filter Toolbar */}
      <div className="bg-surface border border-line rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="lg:col-span-2 relative">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search title, course code, filename..."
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
          aria-label="Filter by level"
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

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as 'All' | 'Published' | 'Draft')
          }
          className="px-3 py-2 text-sm bg-surface-alt text-ink border border-line rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
        >
          <option value="All">All Statuses</option>
          <option value="Published">Published Only</option>
          <option value="Draft">Unpublished / Draft</option>
        </select>
      </div>

      {/* Materials Table */}
      <div className="bg-surface border border-line rounded-xl overflow-hidden">
        {filteredMaterials.length === 0 ? (
          <div className="p-12 text-center">
            <FileText className="w-10 h-10 text-ink-muted/40 mx-auto mb-3" />
            <p className="font-display text-base font-semibold text-ink mb-1">
              No matching learning materials
            </p>
            <p className="text-sm text-ink-muted mb-5">
              Adjust your filters or upload a new document to this category.
            </p>
            <button
              type="button"
              onClick={openUploadModal}
              disabled={courses.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              Upload Document
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-line bg-surface-alt text-xs font-semibold text-ink-muted">
                  <th className="py-3 px-4">Document &amp; Course</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">File Spec</th>
                  <th className="py-3 px-4">Visibility</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-sm">
                {filteredMaterials.map((m) => (
                  <tr key={m.id} className="hover:bg-surface-hover/60 transition-colors">
                    <td className="py-3.5 px-4 max-w-md">
                      <p className="font-semibold text-ink truncate">{m.title}</p>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-ink-muted mt-0.5">
                        <span className="font-mono font-medium text-brand-ink">
                          {m.courseCode}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{m.level}</span>
                        <span aria-hidden="true">·</span>
                        <span>{m.semester}</span>
                        {m.examYear && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{m.examYear}</span>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-ink-secondary whitespace-nowrap">
                      {m.category}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-ink-secondary font-mono tabular-nums whitespace-nowrap">
                      {m.fileExtension.toUpperCase()} · {formatBytes(m.fileSizeBytes)}
                      <div className="text-[11px] text-ink-muted font-sans">
                        Updated {formatTimestamp(m.updatedAt)}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleTogglePublish(m)}
                        className={`inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer ${
                          m.isPublished
                            ? 'text-emerald-700 dark:text-emerald-400 hover:opacity-80'
                            : 'text-amber-700 dark:text-amber-400 hover:opacity-80'
                        }`}
                      >
                        {m.isPublished ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Published</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>Unpublished</span>
                          </>
                        )}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onPreview(m)}
                          title="Preview & Download"
                          className="p-1.5 text-ink-secondary hover:text-brand-ink hover:bg-brand-soft rounded-md transition-colors cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(m)}
                          title="Edit Metadata"
                          className="p-1.5 text-ink-secondary hover:text-ink hover:bg-surface-hover rounded-md transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openReplaceModal(m)}
                          title="Replace File"
                          className="p-1.5 text-ink-secondary hover:text-ink hover:bg-surface-hover rounded-md transition-colors cursor-pointer"
                        >
                          <RefreshCw className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingMaterial(m)}
                          title="Delete Material"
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

      {/* Upload / Edit Material Modal */}
      {(uploadOpen || editingMaterial) && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface border border-line rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-line flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-ink">
                {editingMaterial ? 'Edit Learning Material' : 'Upload Learning Material'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setUploadOpen(false);
                  setEditingMaterial(null);
                }}
                className="p-1.5 text-ink-muted hover:text-ink rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={editingMaterial ? handleEditSubmit : handleUploadSubmit}
              className="p-6 space-y-4"
            >
              {errorMsg && (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                  Document Title
                </label>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.materialTitleMax}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Module 3: Laplace Transform & Two-Port Networks"
                  className="w-full px-3.5 py-2.5 text-sm bg-surface text-ink border border-line-strong rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                  Description
                </label>
                <textarea
                  required
                  rows={3}
                  maxLength={FIELD_LIMITS.materialDescriptionMax}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Summarize topics, scope, or exam instructions covered in this document..."
                  className="w-full px-3.5 py-2.5 text-sm bg-surface text-ink border border-line-strong rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Course
                  </label>
                  <select
                    required
                    value={courseId}
                    onChange={(e) => handleCourseChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-surface text-ink border border-line-strong rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} — {c.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Document Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as MaterialCategory)}
                    className="w-full px-3.5 py-2.5 text-sm bg-surface text-ink border border-line-strong rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
                  >
                    {MATERIAL_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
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
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Examination Session / Year (optional)
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.examYearMax}
                    value={examYear}
                    onChange={(e) => setExamYear(e.target.value)}
                    placeholder="e.g. 2024/2025"
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-surface text-ink border border-line-strong rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
                  />
                </div>

                <label className="flex items-center gap-2.5 py-2.5 px-3 border border-line rounded-lg cursor-pointer bg-surface-alt">
                  <input
                    type="checkbox"
                    checked={isPublished}
                    onChange={(e) => setIsPublished(e.target.checked)}
                    className="w-4 h-4 accent-brand rounded border-line-strong"
                  />
                  <span className="text-sm font-medium text-ink">
                    Publish immediately to students
                  </span>
                </label>
              </div>

              {!editingMaterial && (
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Document File (PDF, DOC, DOCX, PPTX, XLSX, TXT, ZIP · Max 25 MB)
                  </label>
                  <input
                    type="file"
                    required
                    accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.csv,.zip"
                    onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                    className="w-full text-sm text-ink-secondary file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-brand-soft file:text-brand-ink hover:file:opacity-90 border border-line-strong rounded-lg p-2 bg-surface"
                  />
                </div>
              )}

              <div className="pt-4 border-t border-line flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setUploadOpen(false);
                    setEditingMaterial(null);
                  }}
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
                  <span>
                    {editingMaterial ? 'Save Changes' : 'Upload & Save Material'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Replace Uploaded Document Modal */}
      {replacingMaterial && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface border border-line rounded-xl w-full max-w-lg">
            <div className="px-6 py-4 border-b border-line flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-ink">
                Replace Uploaded Document
              </h3>
              <button
                type="button"
                onClick={() => setReplacingMaterial(null)}
                className="p-1.5 text-ink-muted hover:text-ink rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleReplaceSubmit} className="p-6 space-y-4">
              {errorMsg && (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}
              <div className="text-xs text-ink-secondary bg-surface-alt border border-line rounded-lg p-3">
                <p className="font-semibold text-ink mb-1">
                  {replacingMaterial.title}
                </p>
                <p className="font-mono">
                  Current file: {replacingMaterial.fileName} (
                  {formatBytes(replacingMaterial.fileSizeBytes)})
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                  Select Replacement File (PDF, DOC, DOCX, PPTX, TXT, ZIP)
                </label>
                <input
                  type="file"
                  required
                  accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.csv,.zip"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  className="w-full text-sm text-ink-secondary file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-brand-soft file:text-brand-ink hover:file:opacity-90 border border-line-strong rounded-lg p-2 bg-surface"
                />
              </div>
              <div className="pt-3 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setReplacingMaterial(null)}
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
                  <span>Replace File</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingMaterial && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface border border-line rounded-xl w-full max-w-md p-6">
            <h3 className="font-display text-lg font-semibold text-ink mb-2">
              Delete Learning Material
            </h3>
            <p className="text-sm text-ink-secondary mb-6 leading-relaxed">
              Permanently delete <strong className="text-ink">{deletingMaterial.title}</strong> ({deletingMaterial.courseCode})? Students will no longer be able to view or download this document.
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeletingMaterial(null)}
                className="px-4 py-2 text-sm font-medium text-ink-secondary border border-line-strong rounded-lg hover:bg-surface-hover cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-red-700 rounded-lg hover:bg-red-800 disabled:opacity-60 cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Delete Document</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
