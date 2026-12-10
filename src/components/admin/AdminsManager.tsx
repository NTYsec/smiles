import React, { useMemo, useState } from 'react';
import {
  UserPlus,
  ShieldCheck,
  Clock,
  Trash2,
  X,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Mail,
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
import { emailToInviteId, normalizeEmail } from '../../lib/adminInvites';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  FIELD_LIMITS,
  formatTimestamp,
  type AdminInvite,
  type AdminRecord,
  type UserProfile,
} from '../../types';

interface AddAdminModalProps {
  open: boolean;
  onClose: () => void;
  users: UserProfile[];
  admins: AdminRecord[];
  invites: AdminInvite[];
  onSuccess: () => Promise<void>;
}

export function AddAdminModal({
  open,
  onClose,
  users,
  admins,
  invites,
  onSuccess,
}: AddAdminModalProps) {
  const { firebaseUser, profile } = useAuth();
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const promotableUsers = useMemo(
    () =>
      users.filter(
        (u) =>
          u.role !== 'admin' &&
          normalizeEmail(u.email) !== normalizeEmail(BOOTSTRAPPED_ADMIN_EMAIL) &&
          !admins.some((a) => a.uid === u.uid)
      ),
    [users, admins]
  );

  if (!open) return null;

  const resetAndClose = () => {
    setEmail('');
    setDisplayName('');
    setErrorMsg(null);
    onClose();
  };

  const handleSelectExistingUser = (u: UserProfile) => {
    setEmail(u.email);
    setDisplayName(u.displayName);
    setErrorMsg(null);
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setErrorMsg(null);

    const cleanEmail = normalizeEmail(email);
    const cleanName = displayName.trim().slice(0, FIELD_LIMITS.displayNameMax);

    if (!cleanEmail || !cleanEmail.includes('@') || cleanEmail.length > 254) {
      setErrorMsg('Please enter a valid Google email address.');
      return;
    }
    if (cleanName.length < 2) {
      setErrorMsg('Please enter the administrator full name (at least 2 characters).');
      return;
    }
    if (cleanEmail === normalizeEmail(BOOTSTRAPPED_ADMIN_EMAIL)) {
      setErrorMsg('This account is already the primary bootstrapped administrator.');
      return;
    }
    if (admins.some((a) => normalizeEmail(a.email) === cleanEmail)) {
      setErrorMsg('This user is already an active administrator.');
      return;
    }

    setSubmitting(true);
    try {
      const actorName = (
        profile?.displayName ||
        firebaseUser.displayName ||
        'Administrator'
      ).slice(0, FIELD_LIMITS.displayNameMax);

      const existingUser = users.find(
        (u) => normalizeEmail(u.email) === cleanEmail
      );

      if (existingUser) {
        try {
          await setDoc(doc(db, 'admins', existingUser.uid), {
            uid: existingUser.uid,
            email: cleanEmail,
            displayName: cleanName,
            grantedBy: firebaseUser.uid,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `admins/${existingUser.uid}`);
        }

        try {
          await updateDoc(doc(db, 'users', existingUser.uid), {
            role: 'admin',
            level: 'Staff',
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${existingUser.uid}`);
        }

        try {
          await addDoc(collection(db, 'activities'), {
            action: 'admin_granted',
            summary: `Granted administrator access to ${cleanName} (${cleanEmail})`,
            actorId: firebaseUser.uid,
            actorName,
            targetType: 'admin',
            targetId: existingUser.uid,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, 'activities');
        }
      } else {
        const existingPending = invites.find(
          (i) => normalizeEmail(i.email) === cleanEmail && i.status === 'pending'
        );
        if (existingPending) {
          setErrorMsg('A pending administrator invitation already exists for this email.');
          setSubmitting(false);
          return;
        }

        const inviteId = emailToInviteId(cleanEmail);
        try {
          await setDoc(doc(db, 'adminInvites', inviteId), {
            email: cleanEmail,
            displayName: cleanName,
            status: 'pending',
            grantedBy: firebaseUser.uid,
            grantedByName: actorName,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `adminInvites/${inviteId}`);
        }

        try {
          await addDoc(collection(db, 'activities'), {
            action: 'admin_invited',
            summary: `Pre-authorized ${cleanName} (${cleanEmail}) as an administrator`,
            actorId: firebaseUser.uid,
            actorName,
            targetType: 'admin',
            targetId: inviteId,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, 'activities');
        }
      }

      await onSuccess();
      resetAndClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-surface border border-line rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-line flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-brand-ink" />
            <h3 className="font-display text-lg font-semibold text-ink">
              Add Administrator
            </h3>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className="p-1.5 text-ink-muted hover:text-ink rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleAddAdmin} className="p-6 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-200 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <p className="text-xs text-ink-secondary leading-relaxed">
            Enter a colleague&apos;s Google email address to authorize them. If they
            already have an account, access is granted immediately; otherwise, their
            admin privileges activate automatically when they sign in at{' '}
            <span className="font-mono text-ink">/admin/login</span>.
          </p>

          <div>
            <label className="block text-xs font-medium text-ink-secondary mb-1.5">
              Google Email Address
            </label>
            <input
              type="email"
              required
              maxLength={254}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="colleague@gmail.com"
              className="w-full px-3.5 py-2.5 text-sm bg-surface text-ink border border-line-strong rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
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
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Dr. Samuel Adeyemi"
              className="w-full px-3.5 py-2.5 text-sm bg-surface text-ink border border-line-strong rounded-lg focus:outline-none focus:ring-2 focus:ring-brand"
            />
          </div>

          {promotableUsers.length > 0 && (
            <div className="pt-2">
              <p className="text-xs font-medium text-ink-muted mb-2">
                Or select an existing registered user to promote:
              </p>
              <div className="max-h-36 overflow-y-auto border border-line rounded-lg divide-y divide-line">
                {promotableUsers.map((u) => (
                  <button
                    key={u.uid}
                    type="button"
                    onClick={() => handleSelectExistingUser(u)}
                    className="w-full px-3 py-2 text-left hover:bg-surface-hover flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-ink truncate">
                        {u.displayName}
                      </p>
                      <p className="text-[11px] text-ink-muted truncate">
                        {u.email}
                      </p>
                    </div>
                    <span className="text-[11px] font-medium text-brand-ink shrink-0">
                      Select
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-line flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={resetAndClose}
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
              <span>Authorize Admin</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface AdminsManagerProps {
  admins: AdminRecord[];
  invites: AdminInvite[];
  users: UserProfile[];
  onOpenAddModal: () => void;
  onRefresh: () => Promise<void>;
}

export function AdminsManager({
  admins,
  invites,
  onOpenAddModal,
  onRefresh,
}: AdminsManagerProps) {
  const { firebaseUser, profile } = useAuth();
  const [busyId, setBusyId] = useState<string | null>(null);

  const pendingInvites = useMemo(
    () => invites.filter((i) => i.status === 'pending'),
    [invites]
  );

  const handleRevokeAdmin = async (admin: AdminRecord) => {
    if (!firebaseUser) return;
    if (
      normalizeEmail(admin.email) === normalizeEmail(BOOTSTRAPPED_ADMIN_EMAIL) ||
      admin.uid === firebaseUser.uid
    ) {
      return;
    }
    setBusyId(admin.uid);
    try {
      try {
        await deleteDoc(doc(db, 'admins', admin.uid));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `admins/${admin.uid}`);
      }

      try {
        await updateDoc(doc(db, 'users', admin.uid), {
          role: 'student',
          updatedAt: serverTimestamp(),
        });
      } catch {
        // User profile may not exist yet; ignore
      }

      try {
        await addDoc(collection(db, 'activities'), {
          action: 'admin_revoked',
          summary: `Revoked administrator privileges for ${admin.displayName} (${admin.email})`,
          actorId: firebaseUser.uid,
          actorName: (
            profile?.displayName ||
            firebaseUser.displayName ||
            'Administrator'
          ).slice(0, FIELD_LIMITS.displayNameMax),
          targetType: 'admin',
          targetId: admin.uid,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'activities');
      }

      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleCancelInvite = async (invite: AdminInvite) => {
    setBusyId(invite.id);
    try {
      try {
        await deleteDoc(doc(db, 'adminInvites', invite.id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `adminInvites/${invite.id}`);
      }
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-ink">
            Administrator Access Control
          </h2>
          <p className="text-sm text-ink-secondary">
            Authorize department faculty or staff as administrators and manage pending invitations.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenAddModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-brand rounded-lg hover:bg-brand-hover transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <UserPlus className="w-4 h-4" />
          Add Admin
        </button>
      </div>

      {/* Active Administrators */}
      <div className="bg-surface border border-line rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-line flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-ink">
            Active Administrators
          </h3>
          <span className="font-mono text-xs text-ink-muted tabular-nums">
            {admins.length + 1} Authorized
          </span>
        </div>

        <div className="divide-y divide-line text-sm">
          {/* Primary Bootstrapped Admin */}
          <div className="px-6 py-4 flex items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-ink">
                Primary Department Administrator
              </p>
              <p className="text-xs text-ink-muted mt-0.5">
                {BOOTSTRAPPED_ADMIN_EMAIL} · Root Administrator
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Primary Owner
            </span>
          </div>

          {admins
            .filter(
              (a) =>
                normalizeEmail(a.email) !==
                normalizeEmail(BOOTSTRAPPED_ADMIN_EMAIL)
            )
            .map((a) => {
              const isSelf = a.uid === firebaseUser?.uid;
              return (
                <div
                  key={a.uid}
                  className="px-6 py-4 flex items-center justify-between gap-4"
                >
                  <div>
                    <p className="font-semibold text-ink">{a.displayName}</p>
                    <p className="text-xs text-ink-muted mt-0.5">
                      {a.email} · Granted {formatTimestamp(a.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-ink whitespace-nowrap">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Active Admin
                    </span>
                    {!isSelf && (
                      <button
                        type="button"
                        disabled={busyId === a.uid}
                        onClick={() => handleRevokeAdmin(a)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800 rounded-md hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Revoke
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
        </div>
      </div>

      {/* Pending Invitations */}
      <div className="bg-surface border border-line rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-line flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-ink">
            Pending Admin Invitations
          </h3>
          <span className="font-mono text-xs text-ink-muted tabular-nums">
            {pendingInvites.length} Pending
          </span>
        </div>

        {pendingInvites.length === 0 ? (
          <div className="p-8 text-center text-sm text-ink-muted">
            No pending administrator invitations. Click &ldquo;Add Admin&rdquo; above to
            pre-authorize another email address.
          </div>
        ) : (
          <div className="divide-y divide-line text-sm">
            {pendingInvites.map((inv) => (
              <div
                key={inv.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs text-amber-700 dark:text-amber-400 font-medium mb-1">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Awaiting Sign-In at /admin/login</span>
                  </div>
                  <p className="font-semibold text-ink">{inv.displayName}</p>
                  <p className="text-xs text-ink-muted mt-0.5 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-ink-muted" />
                    <span>{inv.email}</span>
                    <span aria-hidden="true">·</span>
                    <span>Invited {formatTimestamp(inv.createdAt)}</span>
                  </p>
                </div>

                <button
                  type="button"
                  disabled={busyId === inv.id}
                  onClick={() => handleCancelInvite(inv)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800 rounded-md hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-50 cursor-pointer self-start sm:self-center"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Cancel Invite</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
