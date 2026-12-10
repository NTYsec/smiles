import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { auth, db, googleProvider } from '../firebase';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  FIELD_LIMITS,
  type AcademicLevel,
  type UserProfile,
} from '../types';
import { OperationType, handleFirestoreError } from '../lib/firestoreErrors';
import { seedCurriculumIfEmpty } from '../lib/seedCurriculum';
import { emailToInviteId, normalizeEmail } from '../lib/adminInvites';

export type PortalSessionMode = 'admin' | 'student' | null;

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  profile: UserProfile | null;
  isAuthorizedAdmin: boolean;
  portalMode: PortalSessionMode;
  authLoading: boolean;
  authError: string | null;
  needsStudentOnboarding: boolean;
  clearAuthError: () => void;
  signInAsAdmin: () => Promise<boolean>;
  signInAsStudent: () => Promise<boolean>;
  completeStudentOnboarding: (details: {
    displayName: string;
    studentId: string;
    level: AcademicLevel;
  }) => Promise<void>;
  updateStudentProfile: (details: {
    displayName: string;
    studentId: string;
    level: AcademicLevel;
  }) => Promise<void>;
  logout: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const PORTAL_MODE_KEY = 'eie_learn_portal_mode';

async function checkAdminEligibility(user: User): Promise<boolean> {
  if (!user.emailVerified) return false;
  if (user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
    return true;
  }
  try {
    const adminSnap = await getDoc(doc(db, 'admins', user.uid));
    if (adminSnap.exists()) {
      return true;
    }
    if (user.email) {
      const inviteKey = emailToInviteId(user.email);
      const inviteSnap = await getDoc(doc(db, 'adminInvites', inviteKey));
      if (inviteSnap.exists()) {
        const invite = inviteSnap.data() as {
          email?: string;
          displayName?: string;
          status?: string;
          grantedBy?: string;
        };
        if (
          invite.status === 'pending' &&
          invite.email &&
          normalizeEmail(invite.email) === normalizeEmail(user.email) &&
          invite.grantedBy
        ) {
          await setDoc(doc(db, 'admins', user.uid), {
            uid: user.uid,
            email: normalizeEmail(user.email),
            displayName: (
              invite.displayName ||
              user.displayName ||
              'Department Administrator'
            ).slice(0, FIELD_LIMITS.displayNameMax),
            grantedBy: invite.grantedBy,
            inviteKey,
            createdAt: serverTimestamp(),
          });
          await updateDoc(doc(db, 'adminInvites', inviteKey), {
            status: 'accepted',
            acceptedByUid: user.uid,
            updatedAt: serverTimestamp(),
          });
          return true;
        }
      }
    }
    return false;
  } catch {
    return false;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAuthorizedAdmin, setIsAuthorizedAdmin] = useState(false);
  const [portalMode, setPortalMode] = useState<PortalSessionMode>(() => {
    if (typeof window === 'undefined') return null;
    const saved = sessionStorage.getItem(PORTAL_MODE_KEY);
    return saved === 'admin' || saved === 'student' ? saved : null;
  });
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [needsStudentOnboarding, setNeedsStudentOnboarding] = useState(false);
  const suppressAuthListenerRef = useRef(false);

  const persistPortalMode = useCallback((mode: PortalSessionMode) => {
    setPortalMode(mode);
    if (typeof window !== 'undefined') {
      if (mode) {
        sessionStorage.setItem(PORTAL_MODE_KEY, mode);
      } else {
        sessionStorage.removeItem(PORTAL_MODE_KEY);
      }
    }
  }, []);

  const loadUserContext = useCallback(
    async (user: User | null, preferredMode?: PortalSessionMode) => {
      if (!user) {
        setProfile(null);
        setIsAuthorizedAdmin(false);
        setNeedsStudentOnboarding(false);
        persistPortalMode(null);
        setAuthReady(true);
        return;
      }

      const adminEligible = await checkAdminEligibility(user);
      setIsAuthorizedAdmin(adminEligible);

      let existingProfile: UserProfile | null = null;
      const userDocPath = `users/${user.uid}`;
      try {
        const snap = await getDoc(doc(db, 'users', user.uid));
        if (snap.exists()) {
          existingProfile = snap.data() as UserProfile;
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, userDocPath);
      }

      const activeMode =
        preferredMode ??
        (typeof window !== 'undefined'
          ? (sessionStorage.getItem(PORTAL_MODE_KEY) as PortalSessionMode)
          : null) ??
        (adminEligible && existingProfile?.role === 'admin' ? 'admin' : 'student');

      if (activeMode === 'admin') {
        if (!adminEligible) {
          await signOut(auth);
          setProfile(null);
          setIsAuthorizedAdmin(false);
          persistPortalMode(null);
          setAuthError(
            'Access Denied: This Google account is not an authorized EIE Department Administrator. Please use the Student Login portal.'
          );
          setAuthReady(true);
          return;
        }

        if (!existingProfile) {
          const newAdminProfile: Omit<UserProfile, 'createdAt' | 'updatedAt'> & {
            createdAt: ReturnType<typeof serverTimestamp>;
            updatedAt: ReturnType<typeof serverTimestamp>;
          } = {
            uid: user.uid,
            email: user.email || '',
            displayName: (user.displayName || 'Department Administrator').slice(
              0,
              FIELD_LIMITS.displayNameMax
            ),
            studentId: 'ADMIN-01',
            level: 'Staff',
            role: 'admin',
            status: 'active',
            photoUrl: (user.photoURL || '').slice(0, 500),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          try {
            await setDoc(doc(db, 'users', user.uid), newAdminProfile);
            const refreshed = await getDoc(doc(db, 'users', user.uid));
            existingProfile = refreshed.data() as UserProfile;
          } catch (error) {
            handleFirestoreError(error, OperationType.CREATE, userDocPath);
          }
        } else if (existingProfile.role !== 'admin') {
          try {
            await updateDoc(doc(db, 'users', user.uid), {
              role: 'admin',
              level: 'Staff',
              updatedAt: serverTimestamp(),
            });
            const refreshed = await getDoc(doc(db, 'users', user.uid));
            existingProfile = refreshed.data() as UserProfile;
          } catch (error) {
            handleFirestoreError(error, OperationType.UPDATE, userDocPath);
          }
        }

        setProfile(existingProfile);
        setNeedsStudentOnboarding(false);
        persistPortalMode('admin');
        await seedCurriculumIfEmpty(
          user.uid,
          existingProfile?.displayName || user.displayName || 'Administrator'
        );
      } else {
        // Student portal session
        if (!existingProfile) {
          setProfile(null);
          setNeedsStudentOnboarding(true);
          persistPortalMode('student');
        } else {
          setProfile(existingProfile);
          setNeedsStudentOnboarding(false);
          persistPortalMode('student');
        }
      }

      setAuthReady(true);
    },
    [persistPortalMode]
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      if (suppressAuthListenerRef.current) {
        return;
      }
      loadUserContext(user).catch((err) => {
        console.error('Auth initialization error:', err);
        setAuthReady(true);
      });
    });
    return unsubscribe;
  }, [loadUserContext]);

  const signInAsAdmin = useCallback(async (): Promise<boolean> => {
    setAuthError(null);
    setAuthLoading(true);
    suppressAuthListenerRef.current = true;
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const adminEligible = await checkAdminEligibility(cred.user);
      if (!adminEligible) {
        await signOut(auth);
        persistPortalMode(null);
        setAuthError(
          'Access Denied: This Google account is not registered as an authorized administrator. Students must sign in through the Student Login page.'
        );
        return false;
      }
      persistPortalMode('admin');
      await loadUserContext(cred.user, 'admin');
      return true;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to complete administrator sign-in.';
      if (!message.includes('popup-closed-by-user')) {
        setAuthError(message);
      }
      return false;
    } finally {
      suppressAuthListenerRef.current = false;
      setAuthLoading(false);
    }
  }, [loadUserContext, persistPortalMode]);

  const signInAsStudent = useCallback(async (): Promise<boolean> => {
    setAuthError(null);
    setAuthLoading(true);
    suppressAuthListenerRef.current = true;
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      persistPortalMode('student');
      await loadUserContext(cred.user, 'student');
      return true;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to complete student sign-in.';
      if (!message.includes('popup-closed-by-user')) {
        setAuthError(message);
      }
      return false;
    } finally {
      suppressAuthListenerRef.current = false;
      setAuthLoading(false);
    }
  }, [loadUserContext, persistPortalMode]);

  const completeStudentOnboarding = useCallback(
    async (details: {
      displayName: string;
      studentId: string;
      level: AcademicLevel;
    }) => {
      const user = auth.currentUser;
      if (!user) return;
      const userDocPath = `users/${user.uid}`;
      const cleanName = details.displayName.trim().slice(0, FIELD_LIMITS.displayNameMax);
      const cleanStudentId = details.studentId.trim().slice(0, FIELD_LIMITS.studentIdMax);

      try {
        await setDoc(doc(db, 'users', user.uid), {
          uid: user.uid,
          email: user.email || '',
          displayName: cleanName.length >= 2 ? cleanName : 'EIE Student',
          studentId: cleanStudentId,
          level: details.level,
          role: 'student',
          status: 'active',
          photoUrl: (user.photoURL || '').slice(0, 500),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        const snap = await getDoc(doc(db, 'users', user.uid));
        setProfile(snap.data() as UserProfile);
        setNeedsStudentOnboarding(false);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, userDocPath);
      }
    },
    []
  );

  const updateStudentProfile = useCallback(
    async (details: {
      displayName: string;
      studentId: string;
      level: AcademicLevel;
    }) => {
      const user = auth.currentUser;
      if (!user) return;
      const userDocPath = `users/${user.uid}`;
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          displayName: details.displayName.trim().slice(0, FIELD_LIMITS.displayNameMax),
          studentId: details.studentId.trim().slice(0, FIELD_LIMITS.studentIdMax),
          level: details.level,
          updatedAt: serverTimestamp(),
        });
        const snap = await getDoc(doc(db, 'users', user.uid));
        setProfile(snap.data() as UserProfile);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, userDocPath);
      }
    },
    []
  );

  const logout = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
    setIsAuthorizedAdmin(false);
    setNeedsStudentOnboarding(false);
    persistPortalMode(null);
    setAuthError(null);
  }, [persistPortalMode]);

  const getIdToken = useCallback(async () => {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken();
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  return (
    <AuthContext.Provider
      value={{
        authReady,
        firebaseUser,
        profile,
        isAuthorizedAdmin,
        portalMode,
        authLoading,
        authError,
        needsStudentOnboarding,
        clearAuthError,
        signInAsAdmin,
        signInAsStudent,
        completeStudentOnboarding,
        updateStudentProfile,
        logout,
        getIdToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
