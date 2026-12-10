import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'student' | 'admin';
export type AccountStatus = 'active' | 'suspended';

export const ACADEMIC_LEVELS = [
  '100 Level',
  '200 Level',
  '300 Level',
  '400 Level',
  '500 Level',
] as const;

export type AcademicLevel = (typeof ACADEMIC_LEVELS)[number];

export const SEMESTERS = ['First Semester', 'Second Semester'] as const;
export type Semester = (typeof SEMESTERS)[number];

export const MATERIAL_CATEGORIES = [
  'Lecture Notes',
  'Past Examination Questions',
  'Mid-Semester Examination Questions',
  'Assignments',
  'Tutorials and Study Guides',
  'Other Learning Resources',
] as const;

export type MaterialCategory = (typeof MATERIAL_CATEGORIES)[number];

export const ANNOUNCEMENT_CATEGORIES = [
  'Departmental',
  'Examination Update',
  'Academic Notice',
  'Laboratory & Practical',
  'Urgent',
] as const;

export type AnnouncementCategory = (typeof ANNOUNCEMENT_CATEGORIES)[number];

export const BOOTSTRAPPED_ADMIN_EMAIL = 'bossy2812@gmail.com';

// Synchronized with firebase-blueprint.json volumetric constraints
export const FIELD_LIMITS = {
  displayNameMax: 120,
  studentIdMax: 32,
  courseCodeMax: 20,
  courseCodePattern: /^[A-Z0-9\s\-]{3,20}$/,
  courseTitleMax: 140,
  instructorMax: 100,
  courseDescriptionMax: 800,
  materialTitleMax: 180,
  materialDescriptionMax: 1500,
  examYearMax: 16,
  announcementTitleMax: 180,
  announcementBodyMax: 4000,
  activitySummaryMax: 280,
} as const;

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  studentId: string;
  level: AcademicLevel | 'Staff';
  role: UserRole;
  status: AccountStatus;
  photoUrl?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AdminRecord {
  uid: string;
  email: string;
  displayName: string;
  grantedBy: string;
  inviteKey?: string;
  createdAt?: Timestamp;
}

export interface AdminInvite {
  id: string;
  email: string;
  displayName: string;
  status: 'pending' | 'accepted';
  grantedBy: string;
  grantedByName: string;
  acceptedByUid?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Course {
  id: string;
  code: string;
  title: string;
  level: AcademicLevel;
  semester: Semester;
  units: number;
  instructor: string;
  description: string;
  status: 'active' | 'archived';
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface LearningMaterial {
  id: string;
  title: string;
  description: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  level: AcademicLevel;
  semester: Semester;
  category: MaterialCategory;
  examYear: string;
  fileName: string;
  fileExtension: string;
  fileMimeType: string;
  fileSizeBytes: number;
  fileId: string;
  isPublished: boolean;
  uploadedBy: string;
  uploadedByName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  category: AnnouncementCategory;
  targetLevel: 'All Levels' | AcademicLevel;
  isPinned: boolean;
  isPublished: boolean;
  authorId: string;
  authorName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type ActivityAction =
  | 'material_uploaded'
  | 'material_updated'
  | 'material_replaced'
  | 'material_published'
  | 'material_unpublished'
  | 'material_deleted'
  | 'course_created'
  | 'course_updated'
  | 'announcement_posted'
  | 'student_updated'
  | 'admin_invited'
  | 'admin_granted'
  | 'admin_revoked';

export interface ActivityLog {
  id: string;
  action: ActivityAction;
  summary: string;
  actorId: string;
  actorName: string;
  targetType: 'material' | 'course' | 'announcement' | 'student' | 'admin';
  targetId: string;
  createdAt?: Timestamp;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, idx);
  return `${value >= 10 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`;
}

export function formatTimestamp(ts?: Timestamp | null): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Just now';
  return ts.toDate().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDateTime(ts?: Timestamp | null): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Just now';
  return ts.toDate().toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
