import React, { useState } from 'react';
import {
  Plus,
  Bell,
  Pin,
  Edit3,
  Trash2,
  X,
  Loader2,
  CheckCircle2,
  EyeOff,
  AlertCircle,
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
  ANNOUNCEMENT_CATEGORIES,
  FIELD_LIMITS,
  formatDateTime,
  type AcademicLevel,
  type Announcement,
  type AnnouncementCategory,
} from '../../types';

interface AnnouncementsManagerProps {
  announcements: Announcement[];
  onRefresh: () => Promise<void>;
}

export function AnnouncementsManager({
  announcements,
  onRefresh,
}: AnnouncementsManagerProps) {
  const { firebaseUser, profile } = useAuth();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Announcement | null>(null);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] =
    useState<AnnouncementCategory>('Departmental');
  const [targetLevel, setTargetLevel] = useState<'All Levels' | AcademicLevel>(
    'All Levels'
  );
  const [isPinned, setIsPinned] = useState(false);
  const [isPublished, setIsPublished] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const openCreateModal = () => {
    setEditing(null);
    setTitle('');
    setBody('');
    setCategory('Departmental');
    setTargetLevel('All Levels');
    setIsPinned(false);
    setIsPublished(true);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEditModal = (a: Announcement) => {
    setEditing(a);
    setTitle(a.title);
    setBody(a.body);
    setCategory(a.category);
    setTargetLevel(a.targetLevel);
    setIsPinned(a.isPinned);
    setIsPublished(a.isPublished);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setErrorMsg(null);

    const cleanTitle = title.trim().slice(0, FIELD_LIMITS.announcementTitleMax);
    const cleanBody = body.trim().slice(0, FIELD_LIMITS.announcementBodyMax);
    if (cleanTitle.length < 3) {
      setErrorMsg('Announcement title must be at least 3 characters.');
      return;
    }
    if (cleanBody.length < 5) {
      setErrorMsg('Announcement body must be at least 5 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const actorName = (
        profile?.displayName ||
        firebaseUser.displayName ||
        'Department Administration'
      ).slice(0, FIELD_LIMITS.displayNameMax);

      if (editing) {
        const path = `announcements/${editing.id}`;
        try {
          await updateDoc(doc(db, 'announcements', editing.id), {
            title: cleanTitle,
            body: cleanBody,
            category,
            targetLevel,
            isPinned,
            isPublished,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      } else {
        const newId = `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const path = `announcements/${newId}`;
        try {
          await setDoc(doc(db, 'announcements', newId), {
            title: cleanTitle,
            body: cleanBody,
            category,
            targetLevel,
            isPinned,
            isPublished,
            authorId: firebaseUser.uid,
            authorName: actorName,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }

        try {
          await addDoc(collection(db, 'activities'), {
            action: 'announcement_posted',
            summary: `Posted announcement "${cleanTitle}" (${category})`,
            actorId: firebaseUser.uid,
            actorName,
            targetType: 'announcement',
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

  const handleDelete = async (a: Announcement) => {
    try {
      await deleteDoc(doc(db, 'announcements', a.id));
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `announcements/${a.id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-ink">
            Departmental Announcements
          </h2>
          <p className="text-sm text-ink-secondary">
            Publish examination updates, academic notices, and laboratory schedules to students.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          New Announcement
        </button>
      </div>

      {announcements.length === 0 ? (
        <div className="bg-surface border border-line rounded-xl p-12 text-center">
          <Bell className="w-10 h-10 text-ink-muted/40 mx-auto mb-3" />
          <p className="font-display text-base font-semibold text-ink mb-1">
            No announcements posted
          </p>
          <p className="text-sm text-ink-muted">
            Create an announcement to notify EIE students about exams or departmental updates.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {announcements.map((a) => (
            <div
              key={a.id}
              className="bg-surface border border-line rounded-xl p-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted mb-1.5">
                    <span className="font-semibold text-brand-ink">{a.category}</span>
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
                    <span aria-hidden="true">·</span>
                    <span
                      className={`inline-flex items-center gap-1 font-medium ${
                        a.isPublished
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-ink-muted'
                      }`}
                    >
                      {a.isPublished ? (
                        <>
                          <CheckCircle2 className="w-3 h-3" />
                          Published
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3 h-3" />
                          Draft
                        </>
                      )}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-semibold text-ink">
                    {a.title}
                  </h3>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditModal(a)}
                    className="p-2 text-ink-secondary hover:text-ink hover:bg-surface-hover rounded-lg cursor-pointer"
                    title="Edit Announcement"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(a)}
                    className="p-2 text-ink-secondary hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg cursor-pointer"
                    title="Delete Announcement"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <p className="text-sm text-ink-secondary leading-relaxed whitespace-pre-line">
                {a.body}
              </p>
              <p className="text-xs text-ink-muted mt-3">
                Posted by {a.authorName}
              </p>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface border border-line rounded-xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-line flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-ink">
                {editing ? 'Edit Announcement' : 'Publish Announcement'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-ink-muted hover:text-ink rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              {errorMsg && (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                  Announcement Headline
                </label>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.announcementTitleMax}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Second Semester Examination Timetable Released"
                  className="w-full px-3.5 py-2.5 text-sm bg-surface text-ink border border-line-strong rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Notice Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as AnnouncementCategory)
                    }
                    className="w-full px-3.5 py-2.5 text-sm bg-surface text-ink border border-line-strong rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
                  >
                    {ANNOUNCEMENT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Target Audience
                  </label>
                  <select
                    value={targetLevel}
                    onChange={(e) =>
                      setTargetLevel(
                        e.target.value as 'All Levels' | AcademicLevel
                      )
                    }
                    className="w-full px-3.5 py-2.5 text-sm bg-surface text-ink border border-line-strong rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
                  >
                    <option value="All Levels">All Levels</option>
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
                  Notice Body
                </label>
                <textarea
                  required
                  rows={5}
                  maxLength={FIELD_LIMITS.announcementBodyMax}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Write the full departmental notice, dates, venue, or examination instructions..."
                  className="w-full px-3.5 py-2.5 text-sm bg-surface text-ink border border-line-strong rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
                />
              </div>

              <div className="flex flex-wrap gap-4">
                <label className="flex items-center gap-2 text-sm text-ink-secondary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPinned}
                    onChange={(e) => setIsPinned(e.target.checked)}
                    className="w-4 h-4 accent-brand rounded border-line-strong"
                  />
                  <span>Pin to top of student feed</span>
                </label>
                <label className="flex items-center gap-2 text-sm text-ink-secondary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPublished}
                    onChange={(e) => setIsPublished(e.target.checked)}
                    className="w-4 h-4 accent-brand rounded border-line-strong"
                  />
                  <span>Published (visible to students)</span>
                </label>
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
                  <span>{editing ? 'Update Announcement' : 'Publish Notice'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
